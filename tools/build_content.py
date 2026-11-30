#!/usr/bin/env python3
"""Build the reading content from the structured content sources.

Usage:
    python tools/build_content.py                 校验并生成
    python tools/build_content.py --accept-review 核对过解释文本后重记复核基线

Inputs:
    data/content/chapters/*.json   制度与专题各章的正文源
    data/content/documents.json    文档清单：篇章顺序、章节编号与导读
    data/content/review.json       人工解释文本的复核基线（机构级内容指纹）
    assets/directory.js            规范化机构记录，逐字职责的唯一来源

Output:
    assets/content.js              window.PORTAL_DOCS

正文分两类内容，界线不能混：
    名录型条目  只写机构 ID，名称与职责逐字取自规范化记录；
    论述型文字  作者的解释与概括，留在源文件里，按引用机构的内容指纹复核。
职责变了而解释没重看，构建会停下并指出改哪个文件。
"""

from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT_DIR = ROOT / "data" / "content"
CHAPTER_DIR = CONTENT_DIR / "chapters"
DOCUMENTS_JSON = CONTENT_DIR / "documents.json"
REVIEW_JSON = CONTENT_DIR / "review.json"
DIRECTORY_JS = ROOT / "assets" / "directory.js"
CONTENT_JS = ROOT / "assets" / "content.js"

CHAPTER_FIELDS = {"anchor", "title", "kind", "paras", "bullets", "groups", "tail", "orgs"}
DOCUMENT_FIELDS = {"no", "slug", "kind", "title", "subtitle", "lead", "kicker", "question", "chapters", "related"}
RELATED_MIN = 2
RELATED_MAX = 3
ITEM_FIELDS = {"org", "name", "duty", "clauses", "children"}
GROUP_FIELDS = {"name", "items"}
MIN_LITERAL = 8
MAX_LITERAL = 200


def fail(message: str) -> None:
    raise SystemExit(message)


def load_directory() -> dict[str, dict]:
    if not DIRECTORY_JS.exists():
        fail("缺少 assets/directory.js，请先运行 tools/build_directory.py")
    text = DIRECTORY_JS.read_text(encoding="utf-8-sig")
    start = text.index("window.PORTAL_DIRECTORY")
    body = text[text.index("=", start) + 1:].strip().removesuffix(";")
    records = json.loads(body[: body.rindex("]") + 1])
    return {record["id"]: record for record in records}


def fingerprint(record: dict) -> str:
    """机构级语义指纹：名称、上级、体系或职责变了才算变，排版变了不算。"""
    parts = [
        record["id"],
        record.get("name") or "",
        record.get("parent") or "",
        record.get("branch") or "",
        normalize(record.get("duty") or ""),
    ]
    return hashlib.sha1("\x1f".join(parts).encode("utf-8")).hexdigest()[:12]


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)
    return re.sub(r"[\s\u3000]+", "", text)


def clauses_of(duty: str) -> list[str]:
    body = duty.strip().rstrip("。")
    return [part for part in re.split(r"[；;]", body) if part.strip()]


def literal(text: str, where: str) -> str:
    text = text.strip()
    if not (MIN_LITERAL <= len(text) <= MAX_LITERAL):
        fail(f"{where}：作者文本长度 {len(text)} 字，超出 {MIN_LITERAL}–{MAX_LITERAL} 字")
    return text


class Resolver:
    def __init__(self, records: dict[str, dict]):
        self.records = records
        self.refs: list[tuple[str, str]] = []  # (机构 ID, 出处)

    def resolve(self, item, where: str) -> dict:
        if isinstance(item, str):
            spec = {"org": item}
        elif isinstance(item, dict):
            spec = item
        else:
            fail(f"{where}：条目必须是机构 ID 字符串或对象")
        unknown = set(spec) - ITEM_FIELDS
        if unknown:
            fail(f"{where}：无法识别的字段 {sorted(unknown)}；可用字段 {sorted(ITEM_FIELDS)}")
        org_id = spec.get("org")
        if not isinstance(org_id, str) or not org_id:
            fail(f"{where}：条目缺少 org（机构 ID）")
        record = self.records.get(org_id)
        if record is None:
            fail(f"{where}：机构 ID 不存在于规范化记录：{org_id}")
        self.refs.append((org_id, where))

        if "duty" in spec and "clauses" in spec:
            fail(f"{where}：duty 与 clauses 只能取其一")

        if "clauses" in spec:
            picked = self.pick(record, spec["clauses"], where)
            duty = "；".join(picked) + "。"
            source = "dutyRef"
        elif "duty" in spec:
            duty = literal(spec["duty"], where)
            source = "author"
        else:
            duty = record["duty"].strip()
            source = "dutyRef"

        if "name" in spec and not str(spec["name"]).strip():
            fail(f"{where}：name 不能为空")
        entry = {
            "name": spec.get("name") or record["name"],
            "duty": duty,
            "org": org_id,
        }
        children = spec.get("children") or []
        if children:
            entry["children"] = [self.resolve(child, f"{where}.children[{index}]") for index, child in enumerate(children)]
        entry["source"] = source
        return entry

    def pick(self, record: dict, spec, where: str) -> list[str]:
        clauses = clauses_of(record["duty"])
        if isinstance(spec, list) and len(spec) == 2 and all(isinstance(n, int) for n in spec):
            first, last = spec
        elif isinstance(spec, int):
            first = last = spec
        else:
            fail(f"{where}：clauses 需为序号或 [起, 止]，当前为 {spec!r}")
        if not (1 <= first <= last <= len(clauses)):
            fail(f"{where}：clauses {spec} 超出范围；该机构职责共 {len(clauses)} 个分句")
        return [clause.strip() for clause in clauses[first - 1: last]]


def load_chapters() -> dict[str, dict]:
    if not CHAPTER_DIR.is_dir():
        fail(f"找不到正文源目录：{CHAPTER_DIR}")
    chapters = {}
    for path in sorted(CHAPTER_DIR.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        unknown = set(data) - CHAPTER_FIELDS
        if unknown:
            fail(f"chapters/{path.name}：无法识别的字段 {sorted(unknown)}")
        anchor = data.get("anchor")
        if anchor != path.stem:
            fail(f"chapters/{path.name}：anchor 应为「{path.stem}」，当前为「{anchor}」")
        if anchor in chapters:
            fail(f"chapters/{path.name}：章标识重复")
        for key in ("title", "kind"):
            if not data.get(key):
                fail(f"chapters/{path.name}：缺少 {key}")
        chapters[anchor] = (path, data)
    if not chapters:
        fail(f"{CHAPTER_DIR} 下没有正文源")
    return chapters


def build_chapter(path: Path, data: dict, number: str, resolver: Resolver) -> dict:
    where = f"chapters/{path.name}"
    chapter = {"no": number, "title": data["title"], "anchor": data["anchor"], "kind": data["kind"]}
    for key in ("paras", "bullets", "tail"):
        if key in data:
            if not isinstance(data[key], list):
                fail(f"{where}：{key} 必须是数组")
            chapter[key] = [literal(text, f"{where} {key}[{index}]") for index, text in enumerate(data[key])]
    if "groups" in data:
        if not isinstance(data["groups"], list):
            fail(f"{where}：groups 必须是数组")
        groups = []
        for index, group in enumerate(data["groups"]):
            spot = f"{where} groups[{index}]"
            if not isinstance(group, dict):
                fail(f"{spot}：分组必须是对象")
            unknown = set(group) - GROUP_FIELDS
            if unknown:
                fail(f"{spot}：无法识别的字段 {sorted(unknown)}")
            if not group.get("name") or not isinstance(group.get("items"), list):
                fail(f"{spot}：分组需要 name 与 items")
            groups.append({
                "name": group["name"],
                "items": [resolver.resolve(item, f"{spot}.items[{i}]") for i, item in enumerate(group["items"])],
            })
        chapter["groups"] = groups
    orgs = data.get("orgs") or []
    if not isinstance(orgs, list):
        fail(f"{where}：orgs 必须是数组")
    for org_id in orgs:
        if org_id not in resolver.records:
            fail(f"{where}：orgs 引用了不存在的机构：{org_id}")
        resolver.refs.append((org_id, f"{where} 的相关机构（{data['title']}）"))
    chapter["orgs"] = orgs
    if not any(chapter.get(key) for key in ("paras", "bullets", "groups", "tail")):
        fail(f"{where}：这一章没有正文")
    return chapter


def load_documents(chapters: dict[str, tuple], resolver: Resolver) -> dict:
    if not DOCUMENTS_JSON.exists():
        fail(f"找不到文档清单：{DOCUMENTS_JSON}")
    config = json.loads(DOCUMENTS_JSON.read_text(encoding="utf-8"))
    if not config.get("source"):
        fail("documents.json：缺少 source（资料来源署名）")
    documents = []
    used = {}
    for index, document in enumerate(config.get("documents") or []):
        where = f"documents.json.documents[{index}]"
        unknown = set(document) - DOCUMENT_FIELDS
        if unknown:
            fail(f"{where}：无法识别的字段 {sorted(unknown)}")
        for key in ("slug", "kind", "title", "subtitle", "lead"):
            if not document.get(key):
                fail(f"{where}：缺少 {key}")
        if index and not str(document.get("no") or "").strip():
            fail(f"{where}：专题缺少编号 no")
        if index and not str(document.get("question") or "").strip():
            fail(f"{where}：专题缺少核心问题 question")
        entries = document.get("chapters") or []
        if not entries:
            fail(f"{where}：没有章节")
        resolved = []
        for position, entry in enumerate(entries):
            spot = f"{where}.chapters[{position}]"
            anchor = entry.get("chapter") if isinstance(entry, dict) else None
            number = entry.get("no") if isinstance(entry, dict) else None
            if anchor not in chapters:
                fail(f"{spot}：未知章节「{anchor}」，可用 {sorted(chapters)}")
            if not isinstance(number, str) or not number.strip():
                fail(f"{spot}：缺少章节编号 no")
            if anchor in used and used[anchor] != number:
                fail(f"{spot}：章节「{anchor}」在前一份文档中编号为 {used[anchor]}，这里却是 {number}")
            used[anchor] = number
            resolved.append(build_chapter(chapters[anchor][0], chapters[anchor][1], number, resolver))
        item = {}
        if index:
            item["no"] = document["no"]
        item |= {
            "slug": document["slug"],
            "kind": document["kind"],
            "title": document["title"],
            "subtitle": document["subtitle"],
            "lead": document["lead"],
        }
        if document.get("kicker"):
            item["kicker"] = document["kicker"]
        if document.get("question"):
            item["question"] = literal(str(document["question"]), f"{where}.question")
        item["chapters"] = resolved
        item["source"] = config["source"]
        documents.append(item)
    if not documents:
        fail("documents.json：没有文档")
    unused = sorted(set(chapters) - set(used))
    if unused:
        fail(f"以下章节没有被任何文档引用：{unused}")
    if documents[0]["slug"] != "governance":
        fail("documents.json：第一份文档必须是 governance（国家制度），它决定首页入口")
    validate_related(config.get("documents") or [], documents)
    return {"governance": documents[0], "topics": documents[1:], "source": config["source"]}


def validate_related(raw_documents: list[dict], documents: list[dict]) -> None:
    """延伸阅读只允许指向存在的专题，且不得自引。"""
    slugs = {document["slug"] for document in documents}
    for index, document in enumerate(raw_documents):
        related = document.get("related")
        if related is None:
            continue
        where = f"documents.json.documents[{index}].related"
        if not isinstance(related, list):
            fail(f"{where}：必须是专题标识数组")
        if not RELATED_MIN <= len(related) <= RELATED_MAX:
            fail(f"{where}：应为 {RELATED_MIN}–{RELATED_MAX} 个专题")
        if len(set(related)) != len(related):
            fail(f"{where}：有重复的专题标识")
        for slug in related:
            if slug == document["slug"]:
                fail(f"{where}：不得指向本篇专题（{slug}）")
            if slug not in slugs:
                fail(f"{where}：未知专题「{slug}」，可用 {sorted(slugs)}")
        for item in documents:
            if item["slug"] == document["slug"]:
                item["related"] = list(related)


def review_gate(refs: list[tuple[str, str]], records: dict[str, dict], accept: bool) -> None:
    current = {}
    for org_id, _ in refs:
        current[org_id] = fingerprint(records[org_id])
    if accept:
        stamp = datetime.date.today().isoformat()
        payload = {
            "note": "人工解释文本的复核基线。机构名称、上级、体系或职责变化后，须重读引用它的章节，再运行 python tools/build_content.py --accept-review。",
            "reviewed": stamp,
            "fingerprints": dict(sorted(current.items())),
        }
        with REVIEW_JSON.open("w", encoding="utf-8", newline="\n") as handle:
            handle.write(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")
        print(f"复核基线已更新：{len(current)} 个机构（{stamp}）")
        return

    if not REVIEW_JSON.exists():
        fail("缺少 data/content/review.json；核对正文后运行 python tools/build_content.py --accept-review")

    baseline = json.loads(REVIEW_JSON.read_text(encoding="utf-8")).get("fingerprints") or {}
    places: dict[str, list[str]] = {}
    for org_id, where in refs:
        places.setdefault(org_id, [])
        if where not in places[org_id]:
            places[org_id].append(where)

    problems = []
    for org_id, digest in current.items():
        if org_id not in baseline:
            problems.append(f"  未复核的引用 {records[org_id]['name']}（{org_id}）← {places[org_id][0]}")
        elif baseline[org_id] != digest:
            problems.append(
                f"  职责或名称已变 {records[org_id]['name']}（{org_id}）；先重读 {places[org_id][0]}"
                + (f" 等 {len(places[org_id])} 处" if len(places[org_id]) > 1 else "")
            )
    if problems:
        fail("正文解释与机构记录已不一致，构建停止：\n" + "\n".join(problems)
             + "\n确认解释仍然成立后运行 python tools/build_content.py --accept-review")


def count_references(documents: dict) -> tuple[int, int, int, int]:
    refs: list[str] = []
    entries = literals = 0
    for document in [documents["governance"], *documents["topics"]]:
        for chapter in document["chapters"]:
            refs.extend(chapter["orgs"])
            for group in chapter.get("groups", []):
                for item in group["items"]:
                    stack = [item]
                    while stack:
                        node = stack.pop()
                        refs.append(node["org"])
                        entries += 1
                        if node["source"] == "author":
                            literals += 1
                        stack.extend(node.get("children") or [])
    return len(refs), len(set(refs)), entries, literals


def quote(text: str) -> str:
    return json.dumps(text, ensure_ascii=False)


def render_texts(values: list[str], indent: int) -> str:
    """短文一行排完，长段落一段一行。"""
    pad = "  " * indent
    inline = "[" + ", ".join(quote(value) for value in values) + "]"
    if len(inline) <= 96:
        return inline
    return "[\n" + ",\n".join(pad + "  " + quote(value) for value in values) + "\n" + pad + "]"


def render_item(entry: dict) -> str:
    return json.dumps(entry, ensure_ascii=False, separators=(",", ":"))


def render_block(pad: str, parts: list[str]) -> str:
    return pad + "{\n" + ",\n".join(pad + "  " + part for part in parts) + "\n" + pad + "}"


def render_groups(groups: list[dict], indent: int) -> str:
    pad = "  " * indent
    lines = ['"groups": [']
    for position, group in enumerate(groups):
        lines.append(pad + "  {")
        lines.append(pad + '    "name": ' + quote(group["name"]) + ",")
        lines.append(pad + '    "items": [')
        items = group["items"]
        for index, item in enumerate(items):
            lines.append(pad + "      " + render_item(item) + ("," if index < len(items) - 1 else ""))
        lines.append(pad + "    ]")
        lines.append(pad + "  }" + ("," if position < len(groups) - 1 else ""))
    lines.append(pad + "]")
    return "\n".join(lines)


def render_chapter(chapter: dict, indent: int) -> str:
    pad = "  " * indent
    parts = [quote(key) + ": " + quote(chapter[key]) for key in ("no", "title", "anchor", "kind")]
    for key in ("paras", "bullets", "tail"):
        if chapter.get(key):
            parts.append(quote(key) + ": " + render_texts(chapter[key], indent + 1))
    if chapter.get("groups"):
        parts.append(render_groups(chapter["groups"], indent))
    if chapter.get("orgs"):
        parts.append('"orgs": ' + render_texts(chapter["orgs"], indent + 1))
    return render_block(pad, parts)


def render_document(document: dict, indent: int, trailing: bool = False) -> str:
    pad = "  " * indent
    parts = [quote(key) + ": " + quote(document[key])
             for key in ("no", "slug", "kind", "title", "subtitle", "lead", "kicker", "question") if document.get(key)]
    chapters = document["chapters"]
    parts.append('"chapters": [\n' + ",\n".join(render_chapter(chapter, indent + 2) for chapter in chapters) + "\n" + pad + "  ]")
    if document.get("related"):
        parts.append('"related": [' + ", ".join(quote(slug) for slug in document["related"]) + "]")
    parts.append('"source": ' + quote(document["source"]))
    return render_block(pad, parts) + ("," if trailing else "")


def write_output(documents: dict) -> None:
    payload = {
        "governance": documents["governance"],
        "topics": documents["topics"],
        "source": documents["source"],
    }
    body = "\n".join([
        "{",
        '  "governance": ' + render_document(payload["governance"], 1, trailing=True).lstrip(),
        '  "topics": [',
        ",\n".join(render_document(topic, 2) for topic in payload["topics"]),
        "  ],",
        '  "source": ' + quote(payload["source"]),
        "}",
    ])
    if json.loads(body) != payload:  # 排版逻辑写坏了，宁可停下也不要写出坏文件
        fail("生成正文时排版与数据不一致，已停止")
    CONTENT_JS.write_text(
        "/* 由 tools/build_content.py 生成；正文源见 data/content/，名录条目逐字取自机构记录。 */\n"
        "window.PORTAL_DOCS=" + body + ";\n",
        encoding="utf-8",
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="生成制度与专题正文")
    parser.add_argument("--accept-review", action="store_true", help="核对过解释文本后重记复核基线")
    args = parser.parse_args()

    records = load_directory()
    chapters = load_chapters()
    resolver = Resolver(records)
    documents = load_documents(chapters, resolver)
    review_gate(resolver.refs, records, args.accept_review)
    write_output(documents)

    references, unique, entries, literals = count_references(documents)
    print(f"制度 {len(documents['governance']['chapters'])} 章；专题 {len(documents['topics'])} 篇")
    print(f"引用 {references} 处，去重 {unique} 个机构；名录条目 {entries} 条（作者概括 {literals} 条）")
    print(f"已写入 {CONTENT_JS.relative_to(ROOT)}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, json.JSONDecodeError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        raise SystemExit(1)
