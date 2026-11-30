#!/usr/bin/env python3
"""Generate the static traditional color registry from data/colors.json."""

from __future__ import annotations

import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "colors.json"
OUTPUT = ROOT / "assets" / "colors-data.js"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def build() -> dict:
    data = json.loads(SOURCE.read_text(encoding="utf-8-sig"))
    require(data.get("schemaVersion") == 1, "data/colors.json: schemaVersion must be 1")
    families = data.get("families")
    colors = data.get("colors")
    require(isinstance(families, list) and families, "data/colors.json: families must be a non-empty list")
    require(isinstance(colors, list) and colors, "data/colors.json: colors must be a non-empty list")

    family_ids: set[str] = set()
    for family in families:
        family_id = family.get("id")
        require(isinstance(family_id, str) and re.fullmatch(r"[a-z0-9][a-z0-9-]*", family_id), f"Invalid family id: {family_id!r}")
        require(family_id not in family_ids, f"Duplicate family id: {family_id}")
        require(bool(family.get("name")), f"Family is missing name: {family_id}")
        family_ids.add(family_id)

    color_ids: set[str] = set()
    for color in colors:
        color_id = color.get("id")
        require(isinstance(color_id, str) and re.fullmatch(r"[a-z0-9][a-z0-9-]*", color_id), f"Invalid color id: {color_id!r}")
        require(color_id not in color_ids, f"Duplicate color id: {color_id}")
        require(bool(color.get("name")) and bool(color.get("pinyin")), f"Color is missing name or pinyin: {color_id}")
        require(isinstance(color.get("hex"), str) and re.fullmatch(r"#[0-9A-Fa-f]{6}", color["hex"]), f"Invalid hex for color: {color_id}")
        require(color.get("family") in family_ids, f"Unknown family for color: {color_id} → {color.get('family')}")
        color_ids.add(color_id)

    return data


def main() -> None:
    data = build()
    payload = json.dumps(data, ensure_ascii=False, indent=2)
    OUTPUT.write_text(f"window.PORTAL_COLORS_DATA = {payload};\n", encoding="utf-8", newline="\n")
    print(f"Generated {OUTPUT.relative_to(ROOT)} ({len(data['families'])} families, {len(data['colors'])} colors)")


if __name__ == "__main__":
    main()
