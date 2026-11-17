#!/usr/bin/env python3
"""Generate the portal institution data from the two source docx files.

Usage:
    python tools/build_directory.py

Sources:
    设计稿/源文件/天华帝国党政议机构职责名录.docx   (canonical: names + duties)
    设计稿/源文件/天华帝国党政议机构名录.docx       (cross-check: names + levels)

Outputs:
    assets/data.js        45 curated records used by the homepage and reading pages
    assets/directory.js   4,137 records, loaded only by the institution directory
    assets/overview.js    counts for the overview page, derived from the same records
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path
import xml.etree.ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = ROOT / "设计稿" / "源文件"
DUTY_DOC = SRC_DIR / "天华帝国党政议机构职责名录.docx"
NAME_DOC = SRC_DIR / "天华帝国党政议机构名录.docx"
DATA_JS = ROOT / "assets" / "data.js"
DIRECTORY_JS = ROOT / "assets" / "directory.js"
OVERVIEW_JS = ROOT / "assets" / "overview.js"

SECTIONS = {"一、党": "party", "二、政": "government", "三、议": "parliament"}
SOURCE = "《天华帝国党政议机构职责名录》"
BRANCH_FALLBACK_SECTOR = {"party": "中枢", "parliament": "中枢", "government": ""}
LEVEL_LABELS = {
    0: "最高机关",
    1: "直属大机关",
    2: "司局级机构",
    3: "处室级机构",
    4: "基层处室",
    5: "五级内设机构",
}


def text_of(el: ET.Element) -> str:
    parts = []
    for node in el.iter():
        if node.tag == W + "t" and node.text:
            parts.append(node.text)
    return "".join(parts).strip()


def paragraphs(path: Path):
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
    body = root.find(W + "body")
    for p in body.findall(W + "p"):
        text = text_of(p)
        if not text:
            continue
        ppr = p.find(W + "pPr")
        left = 0
        if ppr is not None:
            ind = ppr.find(W + "ind")
            if ind is not None:
                left = int(ind.get(W + "left", "0") or 0)
        yield left, text


def clean_text(text: str) -> str:
    """Turn wiki-style [[slug|显示名]] references into plain display text."""
    text = re.sub(r"\[\[[^\]|]+\|([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[\[([^\]]+)\]\]", r"\1", text)
    return text.strip()


def split_name_duty(text: str):
    if "\u3000" in text:
        name, duty = text.split("\u3000", 1)
        return clean_text(name), clean_text(duty)
    return clean_text(text), ""


def parse_doc(path: Path, duty_levels, org_levels):
    """Return flat records in document order. Parent is an index, not an id."""
    branch = None
    stack = {}
    records = []
    pending = None
    for left, text in paragraphs(path):
        if text in SECTIONS:
            branch = SECTIONS[text]
            stack = {}
            pending = None
            continue
        if branch is None:
            continue
        if left in duty_levels:
            if pending is not None:
                pending["duty"] = (pending["duty"] + " " + clean_text(text)).strip()
            continue
        if left not in org_levels:
            continue
        name, duty = split_name_duty(text)
        if not name:
            continue
        if left == 0:
            depth = 0 if not any(r["branch"] == branch and r["depth"] == 0 for r in records) else 1
        else:
            depth = org_levels[left]
        parent = stack.get(depth - 1)
        records.append({
            "name": name,
            "duty": duty,
            "branch": branch,
            "depth": depth,
            "parent_index": parent,
            "order": len(records),
        })
        stack[depth] = len(records) - 1
        for key in list(stack):
            if key > depth:
                del stack[key]
        pending = records[-1]
    return records


def validate_pair(duty_records, name_records):
    if len(duty_records) != len(name_records):
        raise SystemExit(f"文档节点数不一致：职责 {len(duty_records)}，名录 {len(name_records)}")
    for i, (a, b) in enumerate(zip(duty_records, name_records)):
        if (a["name"], a["depth"], a["branch"]) != (b["name"], b["depth"], b["branch"]):
            raise SystemExit(
                f"第 {i} 个节点不一致：职责={a['name']}/{a['depth']}/{a['branch']}，"
                f"名录={b['name']}/{b['depth']}/{b['branch']}"
            )


def load_old_data():
    text = DATA_JS.read_text(encoding="utf-8")
    start = text.index("[")
    end = text.rindex("]")
    old = json.loads(text[start:end + 1])
    by_name = {}
    for rec in old:
        if rec["name"] in by_name:
            raise SystemExit(f"现有数据存在重名机构：{rec['name']}")
        by_name[rec["name"]] = rec
    return old, by_name


def make_id(branch, parent_id, name):
    raw = f"{branch}|{parent_id or 'root'}|{name}"
    return f"{branch[0]}-{hashlib.sha1(raw.encode('utf-8')).hexdigest()[:12]}"


def classify_type(depth, name):
    if depth <= 1:
        return LEVEL_LABELS[depth]
    if name.endswith(("处", "室", "科")):
        return "内设处室"
    if name.endswith(("局", "司", "厅", "署", "台", "馆", "中心", "站", "队")):
        return "内设机构"
    if name.endswith("委员会"):
        return "委员会"
    if name.endswith(("部", "院", "行", "总府", "本部", "总局", "总署")):
        return "组成机构"
    return LEVEL_LABELS[depth]


def build_overview(records):
    """Counts for the overview page. Every number is derived from the records."""
    children = Counter(r["parent"] for r in records if r["parent"])
    by_branch = Counter(r["branch"] for r in records)
    by_depth = Counter(r["depth"] for r in records)
    gov_sectors = Counter(r["sector"] for r in records if r["branch"] == "government")
    roots = [r for r in records if not r["parent"]]
    return {
        "total": len(records),
        "branches": [
            {"key": "party", "name": "党务体系", "count": by_branch["party"]},
            {"key": "government", "name": "政府体系", "count": by_branch["government"]},
            {"key": "parliament", "name": "议会体系", "count": by_branch["parliament"]},
        ],
        "depths": [
            {"depth": d, "label": LEVEL_LABELS[d], "count": by_depth[d]}
            for d in sorted(by_depth)
        ],
        "government_sectors": [
            {"name": name, "count": gov_sectors[name]}
            for name in ("中枢", "对外", "生产", "民生", "司法", "国防")
            if gov_sectors[name]
        ],
        "supreme": [
            {"id": r["id"], "name": r["name"], "branch": r["branch"]} for r in roots
        ],
        "direct": [
            {
                "id": r["id"],
                "name": r["name"],
                "branch": r["branch"],
                "type": r["type"],
                "children": children[r["id"]],
            }
            for r in records
            if r["depth"] == 1
        ],
        "source": {
            "duty": DUTY_DOC.name,
            "duty_digest": hashlib.sha256(DUTY_DOC.read_bytes()).hexdigest()[:12],
            "names": NAME_DOC.name,
            "names_digest": hashlib.sha256(NAME_DOC.read_bytes()).hexdigest()[:12],
            "branch_label": SOURCE,
        },
    }


def main():
    if not DUTY_DOC.exists() or not NAME_DOC.exists():
        raise SystemExit(f"找不到源文件，请确认：\n{DUTY_DOC}\n{NAME_DOC}")

    duty_records = parse_doc(DUTY_DOC, {283, 340}, {0: 0, 397: 2, 737: 3, 1077: 4, 1417: 5})
    name_records = parse_doc(NAME_DOC, {227}, {0: 0, 340: 2, 680: 3, 1020: 4, 1361: 5})
    validate_pair(duty_records, name_records)

    old, old_by_name = load_old_data()
    records = []
    used_ids = set()
    old_matched = 0

    for index, raw in enumerate(duty_records):
        old_rec = old_by_name.get(raw["name"])
        parent = records[raw["parent_index"]] if raw["parent_index"] is not None else None
        parent_id = parent["id"] if parent else None

        if old_rec:
            rec_id = old_rec["id"]
            old_matched += 1
            if old_rec.get("parent") != parent_id:
                print(
                    f"警告：{raw['name']} 的上级由 {old_rec.get('parent')} 变为 {parent_id}",
                    file=sys.stderr,
                )
        else:
            rec_id = make_id(raw["branch"], parent_id, raw["name"])

        base_id = rec_id
        suffix = 2
        while rec_id in used_ids:
            rec_id = f"{base_id}-{suffix}"
            suffix += 1
        used_ids.add(rec_id)

        sector = old_rec.get("sector", "") if old_rec else (parent["sector"] if parent else "")
        if not sector:
            sector = BRANCH_FALLBACK_SECTOR[raw["branch"]]
        if re.search(r"(法院|检察院)", raw["name"]) and not (old_rec and old_rec.get("sector")):
            sector = "司法"

        record = {
            "id": rec_id,
            "name": raw["name"],
            "branch": raw["branch"],
            "parent": parent_id,
            "duty": raw["duty"],
            "sector": sector,
            "short": (old_rec.get("short") or raw["name"]) if old_rec else raw["name"],
            "alias": old_rec.get("alias", "") if old_rec else "",
            "type": old_rec.get("type") if old_rec else classify_type(raw["depth"], raw["name"]),
            "tags": list(old_rec.get("tags") or []) if old_rec else [],
            "source": SOURCE,
            "updated": old_rec.get("updated", "") if old_rec else "",
            "region": old_rec.get("region", "") if old_rec else "",
            "leader": old_rec.get("leader", "") if old_rec else "",
            "contact": old_rec.get("contact", "") if old_rec else "",
            "name_outer": old_rec.get("name_outer", "") if old_rec else "",
            "name_inner": old_rec.get("name_inner", "") if old_rec else "",
            "relations": list(old_rec.get("relations") or []) if old_rec else [],
            "depth": raw["depth"],
            "order": raw["order"],
            "level_label": LEVEL_LABELS[raw["depth"]],
        }
        if not record["tags"]:
            record["tags"] = [value for value in (record["sector"], record["type"]) if value]
        record["path"] = " / ".join(
            [parent["path"], raw["name"]] if parent else [raw["name"]]
        )
        records.append(record)

    # Drop stale relation targets if a source rename changed a generated id.
    id_set = {r["id"] for r in records}
    for record in records:
        record["relations"] = [
            rel for rel in record["relations"] if rel.get("target") in id_set
        ]

    # The new directory adds judicial review to the political-legal committee's
    # coordinating role. Keep the old relation records and add the court target.
    court = next((r for r in records if r["name"] == "帝国中央法院"), None)
    committee = next((r for r in records if r["name"] == "帝国党中央政法委员会"), None)
    if court and committee:
        targets = {rel.get("target") for rel in committee["relations"]}
        if court["id"] not in targets:
            committee["relations"].append({
                "type": "统协关系",
                "target": court["id"],
                "note": "统协关系，不改变机关隶属。",
            })

    curated_ids = {r["id"] for r in old}
    curated = [r for r in records if r["id"] in curated_ids]
    curated.sort(key=lambda r: next(i for i, o in enumerate(old) if o["id"] == r["id"]))

    validate(records, old, curated, old_matched)

    def slim(record):
        """Keep the generated file small; the app derives path/level/tags/source."""
        out = {
            "id": record["id"],
            "name": record["name"],
            "branch": record["branch"],
            "parent": record["parent"],
            "depth": record["depth"],
            "duty": record["duty"],
            "sector": record["sector"],
            "type": record["type"],
        }
        if record["short"] != record["name"]:
            out["short"] = record["short"]
        for key in ("alias", "name_outer", "name_inner", "updated", "region", "leader", "contact"):
            if record[key]:
                out[key] = record[key]
        if record["tags"] and record["tags"] != [record["sector"], record["type"]]:
            out["tags"] = record["tags"]
        if record["relations"]:
            out["relations"] = record["relations"]
        if record["source"] != SOURCE:
            out["source"] = record["source"]
        return out

    DATA_JS.write_text(
        "window.PORTAL_DATA = " + json.dumps([slim(r) for r in curated], ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    DIRECTORY_JS.write_text(
        "/* 由 tools/build_directory.py 生成；来源：设计稿/源文件/天华帝国党政议机构职责名录.docx */\n"
        "window.PORTAL_DIRECTORY=" + json.dumps([slim(r) for r in records], ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    overview = build_overview(records)
    OVERVIEW_JS.write_text(
        "/* 由 tools/build_directory.py 生成；计数取自正式目录，不手工编辑。 */\n"
        "window.PORTAL_OVERVIEW=" + json.dumps(overview, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"已写入 {DATA_JS.relative_to(ROOT)}（{len(curated)} 条）")
    print(f"已写入 {DIRECTORY_JS.relative_to(ROOT)}（{len(records)} 条）")
    print(f"已写入 {OVERVIEW_JS.relative_to(ROOT)}（{overview['total']} 条统计）")


def validate(records, old, curated, old_matched):
    by_id = {r["id"]: r for r in records}
    if len(by_id) != len(records):
        raise SystemExit("生成数据存在重复 ID")
    if len(curated) != len(old):
        raise SystemExit(f"精选数据不完整：{len(curated)} / {len(old)}")
    if old_matched != len(old):
        raise SystemExit(f"现有 45 条中有 {len(old) - old_matched} 条未匹配")
    missing_duty = [r["name"] for r in records if not r["duty"]]
    if missing_duty:
        raise SystemExit(f"{len(missing_duty)} 条记录缺少职责：{missing_duty[:5]}")
    bad_parent = [r["name"] for r in records if r["parent"] and r["parent"] not in by_id]
    if bad_parent:
        raise SystemExit(f"{len(bad_parent)} 条记录的上级不存在：{bad_parent[:5]}")
    for r in records:
        if r["parent"]:
            parent = by_id[r["parent"]]
            if parent["depth"] != r["depth"] - 1:
                raise SystemExit(f"层级不连续：{r['name']} ← {parent['name']}")
    roots = [r for r in records if not r["parent"]]
    if len(roots) != 3:
        raise SystemExit(f"最高机关数量异常：{len(roots)}")

    print("机构总数：", len(records))
    print("体系分布：", dict(Counter(r["branch"] for r in records)))
    print("层级分布：", dict(sorted(Counter(r["depth"] for r in records).items())))
    print("最高机关：", "、".join(r["name"] for r in roots))
    print("现有精选匹配：", f"{old_matched}/{len(old)}")


if __name__ == "__main__":
    main()
