#!/usr/bin/env python3
"""Build the presentation layer from the curated metadata and the generated directory.

Usage:
    python tools/build_presentation.py

Inputs:
    data/presentation.json   人工摘要与待补说明（只写需要压缩的长职责）
    assets/data.js           45 条精选的 ID 与顺序
    assets/directory.js      全量目录（名称与原始职责）

Output:
    assets/presentation.js   首批 67 个机构的摘要、来源类型与待补说明

摘要只做压缩，不增写职掌：短职责原样摘录，长职责由人工摘要覆盖。
待补事项单独记录，不进入摘要。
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
PRESENTATION_JSON = ROOT / "data" / "presentation.json"
DATA_JS = ROOT / "assets" / "data.js"
DIRECTORY_JS = ROOT / "assets" / "directory.js"
PRESENTATION_JS = ROOT / "assets" / "presentation.js"

EXCERPT_LIMIT = 90
MIN_LENGTH = 16
MAX_LENGTH = 120
PENDING_MARKERS = ("尚未", "待定", "未定", "待明确")
REVIEW_STATES = {"pending-owner", "signed"}


def fingerprint(text: str) -> str:
    """摘要指纹：只认文字本身，空格与排版差异不算改动。"""
    normalized = re.sub(r"[\s\u3000]+", "", unicodedata.normalize("NFKC", text))
    return hashlib.sha1(normalized.encode("utf-8")).hexdigest()[:12]


def load_assignment(path: Path, marker: str):
    text = path.read_text(encoding="utf-8-sig")
    start = text.index(marker)
    body = text[text.index("=", start) + 1:].strip().removesuffix(";")
    if body.startswith("["):
        return json.loads(body[: body.rindex("]") + 1])
    return json.loads(body[: body.rindex("}") + 1])


def excerpt(duty: str) -> str:
    """Deterministic excerpt: official wording, cut at punctuation, never rewritten."""
    text = re.sub(r"\s+", " ", duty.replace("\u3000", " ")).strip()
    if len(text) <= EXCERPT_LIMIT:
        return text
    head = text[:EXCERPT_LIMIT]
    for mark in ("。", "；", "，"):
        cut = head.rfind(mark)
        if cut >= 40:
            return head[: cut + 1]
    return head.rstrip("，、；：") + "…"


def find_drift(config: dict, items: dict, by_id: dict) -> list[str]:
    """人工摘要被改过而没重签，或签过但缺基线。"""
    reviewed = config.get("reviewed") or {}
    baseline = reviewed.get("fingerprints") or {}
    problems = []
    for org_id, item in items.items():
        if item["source"] != "editorial":
            continue
        name = by_id[org_id]["name"]
        digest = fingerprint(item["summary"])
        if org_id not in baseline:
            problems.append(f"  {name}（{org_id}）没有签署基线")
        elif baseline[org_id] != digest:
            problems.append(f"  {name}（{org_id}）的摘要与签署时不符")
    return problems


def save_review(config: dict, review: str, reviewed: dict) -> None:
    """只回写复核状态，其余字段与顺序保持原样。"""
    ordered = {}
    for key in ("version", "review", "reviewed", "note", "items"):
        if key == "review":
            ordered[key] = review
        elif key == "reviewed":
            ordered[key] = reviewed
        elif key in config:
            ordered[key] = config[key]
    for key, value in config.items():
        ordered.setdefault(key, value)
    with PRESENTATION_JSON.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n")


def review_gate(config: dict, items: dict, by_id: dict, accept: bool) -> tuple[str, dict]:
    review = config.get("review") or ""
    if review not in REVIEW_STATES:
        raise SystemExit(f"data/presentation.json 的 review 取值无效：{review!r}；可用 {sorted(REVIEW_STATES)}")

    editorial_ids = [org_id for org_id, item in items.items() if item["source"] == "editorial"]
    reviewed = dict(config.get("reviewed") or {})

    if accept:
        reviewed = {
            "date": datetime.date.today().isoformat(),
            "by": reviewed.get("by") or "repository-owner",
            "scope": f"人工摘要 {len(editorial_ids)} 条",
            "fingerprints": {org_id: fingerprint(items[org_id]["summary"]) for org_id in editorial_ids},
        }
        save_review(config, "signed", reviewed)
        print(f"复核状态已记为已签署：{len(editorial_ids)} 条人工摘要（{reviewed['date']}）")
        review = "signed"
    elif review == "signed":
        if not reviewed.get("date") or not reviewed.get("by"):
            raise SystemExit("review 为 signed，但缺少 reviewed.date 或 reviewed.by")
        problems = find_drift(config, items, by_id)
        if problems:
            raise SystemExit(
                "人工摘要与签署时不符，构建停止：\n" + "\n".join(problems)
                + "\n核对后运行 python tools/build_presentation.py --accept-review 重新签署"
            )

    public = {key: value for key, value in reviewed.items() if key != "fingerprints"}
    return review, public


def main() -> None:
    parser = argparse.ArgumentParser(description="生成首批机构的公开摘要")
    parser.add_argument("--accept-review", action="store_true", help="核对过人工摘要后记为已签署")
    args = parser.parse_args()

    if not PRESENTATION_JSON.exists():
        raise SystemExit(f"找不到展示配置：{PRESENTATION_JSON}")
    if not DATA_JS.exists() or not DIRECTORY_JS.exists():
        raise SystemExit("缺少 assets/data.js 或 assets/directory.js，请先运行 tools/build_directory.py")

    config = json.loads(PRESENTATION_JSON.read_text(encoding="utf-8"))
    curated = load_assignment(DATA_JS, "window.PORTAL_DATA")
    directory = load_assignment(DIRECTORY_JS, "window.PORTAL_DIRECTORY")
    by_id = {record["id"]: record for record in directory}

    target = [record["id"] for record in curated]
    for record in directory:
        if record["depth"] == 1 and record["id"] not in target:
            target.append(record["id"])

    editorial = config.get("items", {})
    unknown = [key for key in editorial if key not in by_id]
    if unknown:
        raise SystemExit(f"展示配置引用了不存在的机构：{unknown}")

    items = {}
    pending_ids = []
    for org_id in target:
        record = by_id[org_id]
        entry = editorial.get(org_id, {})
        summary = (entry.get("summary") or "").strip()
        source = "editorial" if summary else "excerpt"
        if not summary:
            summary = excerpt(record["duty"])

        if len(summary) < MIN_LENGTH:
            raise SystemExit(f"摘要过短（{len(summary)} 字）：{record['name']}")
        if len(summary) > MAX_LENGTH:
            raise SystemExit(f"摘要过长（{len(summary)} 字）：{record['name']}")
        for marker in PENDING_MARKERS:
            if marker in summary:
                raise SystemExit(f"摘要含待定表述「{marker}」：{record['name']}")

        item = {"summary": summary, "source": source}
        notes = entry.get("notes") or []
        if notes:
            for note in notes:
                if not note.get("text"):
                    raise SystemExit(f"待补说明缺少正文：{record['name']}")
                pending_ids.append(org_id)
            item["notes"] = notes
        items[org_id] = item

    stale = [key for key in editorial if key not in items]
    if stale:
        raise SystemExit(f"展示配置存在未纳入首批的条目：{stale}")

    review, reviewed = review_gate(config, items, by_id, args.accept_review)

    payload = {
        "version": config.get("version", ""),
        "review": review,
        "reviewed": reviewed,
        "count": len(items),
        "items": items,
    }
    PRESENTATION_JS.write_text(
        "/* 由 tools/build_presentation.py 生成；人工摘要见 data/presentation.json。 */\n"
        "window.PORTAL_PRESENTATION=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )

    editorial_count = sum(1 for item in items.values() if item["source"] == "editorial")
    excerpt_count = len(items) - editorial_count
    print(f"首批机构：{len(items)}（精选 {len(curated)} + 直属大机关，去重后）")
    print(f"人工摘要：{editorial_count}；官方原句摘录：{excerpt_count}")
    print(f"待补说明：{len(pending_ids)} 个机构")
    print(f"复核状态：{review}")
    print(f"已写入 {PRESENTATION_JS.relative_to(ROOT)}")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, json.JSONDecodeError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        raise SystemExit(1)
