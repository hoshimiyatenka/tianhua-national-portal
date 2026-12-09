#!/usr/bin/env python3
"""Check repository contracts and reproduce generated files in isolation.

Uses only Python's standard library plus Node.js. Does not rewrite project data.
"""

from __future__ import annotations

import ast
from collections import Counter
from hashlib import sha256
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED = {".git", "node_modules", ".venv", "venv", "__pycache__", ".cache", "tmp", "temp", "dist", "build", "coverage"}
TEXT_SUFFIXES = {".md", ".py", ".mjs", ".js", ".ts", ".tsx", ".css", ".html", ".json", ".yml", ".yaml", ".bat"}
KEY_PATTERNS = [
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{40,}\b"),
    re.compile(r"\bsk-(?:proj-)?[A-Za-z0-9_-]{40,}\b"),
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
]


def require(condition, message):
    if not condition:
        raise ValueError(message)


# 与 tools/build_directory.py 的 abbr_of 保持一致：只剥国号与党名冠前缀。
ABBR_PREFIXES = (
    "天华帝国最高人民议会",
    "天华帝国中央政府",
    "天华帝国中央军事",
    "天华帝国",
    "帝国党中央",
    "帝国",
)


def derive_abbr(name):
    for prefix in ABBR_PREFIXES:
        if name.startswith(prefix) and len(name) - len(prefix) > 1:
            return name[len(prefix):]
    return name


def run(command, cwd=ROOT):
    result = subprocess.run(command, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    require(result.returncode == 0, f"Command failed: {command[0]} {command[1]}\n{result.stderr[-3000:]}\n{result.stdout[-1000:]}")
    return result.stdout


def files():
    for directory, children, names in os.walk(ROOT):
        children[:] = [name for name in children if name not in EXCLUDED]
        for name in names:
            yield Path(directory) / name


def check_tracked_hygiene():
    probe = subprocess.run(["git", "rev-parse", "--show-toplevel"], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    if probe.returncode:
        return
    require(Path(probe.stdout.strip()).resolve() == ROOT, "Website must be the repository root")
    tracked = run(["git", "ls-files", "-z"]).split("\0")
    for name in filter(None, tracked):
        path = Path(name)
        forbidden = any(part in EXCLUDED - {".git"} for part in path.parts)
        forbidden = forbidden or path.name.startswith("~$")
        forbidden = forbidden or (path.name.startswith(".env") and path.name != ".env.example")
        forbidden = forbidden or path.suffix.lower() in {".pem", ".key", ".zip", ".log", ".pyc", ".pyo"}
        require(not forbidden, f"Forbidden tracked artifact: {name}")
    print("Tracked file hygiene: passed")


def assignment(path, symbol):
    text = path.read_text(encoding="utf-8-sig")
    prefix, found, value = text.partition(f"window.{symbol}")
    require(found, f"Missing assignment: {path.relative_to(ROOT)}")
    return json.loads(value.split("=", 1)[1].strip().removesuffix(";"))


def check_records(directory, curated):
    require(isinstance(directory, list) and directory, "Directory is empty or not a list")
    require(isinstance(curated, list) and curated, "Curated data is empty or not a list")
    by_id = {}
    for item in directory:
        require(isinstance(item, dict), "Institution record must be an object")
        for key in ("id", "name", "duty", "branch"):
            require(isinstance(item.get(key), str) and item[key].strip(), f"Missing institution field: {key}")
        require(item["id"] not in by_id, f"Duplicate institution ID: {item['id']}")
        require(item["branch"] in {"party", "government", "parliament"}, f"Unknown branch: {item['id']}")
        require(isinstance(item.get("depth"), int) and item["depth"] >= 0, f"Invalid depth: {item['id']}")
        require("parent" in item, f"Missing parent field: {item['id']}")
        # 检索简称必须能从全称确定性抽出，且不能改 ID、改名或塞进别的内容
        expected_abbr = derive_abbr(item["name"])
        require(
            item.get("abbr", item["name"]) == expected_abbr,
            f"Invalid search abbr: {item['id']} ({item.get('abbr')} vs {expected_abbr})",
        )
        by_id[item["id"]] = item
    roots = [item for item in directory if item["parent"] is None]
    require({item["id"] for item in roots} == {"party", "government", "parliament"}, "The three root institution IDs must remain distinct")
    require(len(roots) == 3 and {r["branch"] for r in roots} == {"party", "government", "parliament"}, "Invalid supreme institution branches")
    for item in directory:
        if item["parent"] is None:
            require(item["depth"] == 0, f"Root depth is not zero: {item['id']}")
        else:
            parent = by_id.get(item["parent"])
            require(parent is not None, f"Unknown parent: {item['id']}")
            require(parent["branch"] == item["branch"], f"Cross-branch administrative parent: {item['id']}")
            require(parent["depth"] == item["depth"] - 1, f"Non-contiguous depth: {item['id']}")
        seen = set()
        current = item
        while current is not None:
            require(current["id"] not in seen, f"Institution cycle: {item['id']}")
            seen.add(current["id"])
            current = by_id.get(current["parent"]) if current["parent"] else None
        for relation in item.get("relations", []):
            require(relation.get("target") in by_id and relation.get("type"), f"Invalid typed relation: {item['id']}")
    require(len({item["id"] for item in curated}) == len(curated), "Duplicate curated IDs")
    for item in curated:
        require(item["id"] in by_id, f"Curated institution missing in directory: {item['id']}")
        require(item == by_id[item["id"]], f"Curated and directory record differ: {item['id']}")
    print(f"Institutions: passed ({len(directory)} total, {len(curated)} curated, branches {dict(Counter(r['branch'] for r in directory))})")


def check_warships(snapshot, generated, directory):
    require(isinstance(snapshot, dict) and isinstance(generated, dict), "Warship data must be an object")
    require(generated == snapshot, "Generated warship asset differs from data/warships-source.json")
    source = snapshot.get("source") or {}
    require(source.get("name") and source.get("file"), "Warship snapshot is missing its source record")
    require(isinstance(source.get("sha256"), str) and re.fullmatch(r"[0-9a-f]{64}", source["sha256"]), "Invalid official source SHA-256")
    require(isinstance(source.get("entries"), int) and source["entries"] > 0, "Invalid official source entry count")

    records = {key: snapshot.get(key) for key in ("navy", "units", "ships")}
    encoded = json.dumps(records, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    require(snapshot.get("recordsSha256") == sha256(encoded).hexdigest(), "Warship record digest mismatch")

    navy = records["navy"]
    units = records["units"]
    ships = records["ships"]
    require(isinstance(navy, dict) and navy.get("id") == "navy-command", "Warship snapshot must contain navy-command")
    require(isinstance(units, list) and len(units) == 8, "Warship snapshot must contain exactly 8 naval units")
    require(isinstance(ships, list) and ships, "Warship snapshot contains no ships")

    unit_ids = set()
    for unit in units:
        require(isinstance(unit, dict), "Naval unit must be an object")
        for key in ("id", "name", "parent"):
            require(isinstance(unit.get(key), str) and unit[key].strip(), f"Missing naval unit field: {key}")
        require(unit["id"] not in unit_ids, f"Duplicate naval unit ID: {unit['id']}")
        require(unit["parent"] == navy["id"], f"Naval unit is not under navy-command: {unit['id']}")
        unit_ids.add(unit["id"])

    ship_ids = set()
    parents = Counter()
    for ship in ships:
        require(isinstance(ship, dict), "Warship must be an object")
        for key in ("id", "name", "parent"):
            require(isinstance(ship.get(key), str) and ship[key].strip(), f"Missing warship field: {key}")
        require(ship["id"] not in ship_ids, f"Duplicate warship ID: {ship['id']}")
        require(ship["id"] not in unit_ids and ship["id"] != navy["id"], f"Warship ID collides with a naval office: {ship['id']}")
        require(ship["parent"] in unit_ids, f"Warship has an unknown naval parent: {ship['id']}")
        require(ship.get("category") == "military" and isinstance(ship.get("spec"), list), f"Invalid warship record: {ship['id']}")
        ship_ids.add(ship["id"])
        parents[ship["parent"]] += 1

    by_name = {}
    for item in directory:
        by_name.setdefault(item["name"], []).append(item)

    def portal_record(name):
        matches = by_name.get(name, [])
        require(len(matches) == 1, f"Naval office does not map uniquely to the portal directory: {name}")
        return matches[0]

    portal_navy = portal_record(navy["name"])
    for unit in units:
        portal_unit = portal_record(unit["name"])
        require(portal_unit["parent"] == portal_navy["id"], f"Portal naval hierarchy differs for: {unit['name']}")
        require(parents[unit["id"]] > 0, f"Naval unit has no warships: {unit['id']}")

    print(
        f"Warships: passed ({len(ships)} ships, {len(units)} naval units, "
        f"source entries {source['entries']}; parent links and portal hierarchy preserved)"
    )


def check_local_government(data):
    """地方政府名录：区划层级、ID 唯一、计数自洽，以及机关体例。

    区划名称取自源文件；机关全称由体例表拼出，不逐条落盘，因此这里校验的是模板与覆盖项。
    """
    require(isinstance(data, dict) and isinstance(data.get("states"), list) and data["states"], "Local directory is empty")
    source = data.get("source") or {}
    require(source.get("name") and source.get("digest"), "Local directory is missing its source record")

    seen = set()

    def claim(value, where):
        require(isinstance(value, str) and value.strip(), f"Missing local ID: {where}")
        require(value not in seen, f"Duplicate local ID: {value}")
        seen.add(value)

    states = data["states"]
    provinces = 0
    cities = 0
    counties = 0
    for state in states:
        for key in ("id", "name", "rank", "note"):
            require(isinstance(state.get(key), str) and state[key].strip(), f"Missing state field {key}: {state.get('name')}")
        require(state["rank"] in {"京", "州"}, f"Unknown state rank: {state['id']}")
        claim(state["id"], state["name"])
        seat = state.get("seat")
        if seat is not None:
            require(isinstance(seat, list) and len(seat) >= 2, f"Invalid state seat: {state['id']}")
            claim(seat[0], state["name"])
            cities += 1
        require(isinstance(state.get("provinces"), list), f"Missing province list: {state['id']}")
        for province in state["provinces"]:
            for key in ("id", "name", "note"):
                require(isinstance(province.get(key), str) and province[key].strip(), f"Missing province field {key}: {state['name']}")
            require(province["name"].endswith("省"), f"Province name must end with 省: {province['name']}")
            claim(province["id"], province["name"])
            provinces += 1
            seat = province.get("seat")
            require(isinstance(seat, list) and len(seat) == 2, f"Invalid province seat: {province['name']}")
            require(seat[1].endswith(("市", "县")), f"Province seat must be a city or county: {seat[1]}")
            claim(seat[0], province["name"])
            cities += 1
            require(isinstance(province.get("cities"), list) and province["cities"], f"Empty city list: {province['name']}")
            for city in province["cities"]:
                require(isinstance(city, list) and len(city) == 2, f"Invalid city record: {province['name']}")
                require(city[1].endswith(("市", "县")), f"City name must end with 市 or 县: {city[1]}")
                claim(city[0], city[1])
                cities += 1
                if city[1].endswith("县"):
                    counties += 1
            counties += 1 if seat[1].endswith("县") else 0

    capital = [state for state in states if state["name"] == "天京"]
    require(len(capital) == 1, "The capital entry must exist exactly once")
    require(not capital[0].get("provinces") and not capital[0].get("seat"), "The capital must not carry provinces or a state seat")

    counts = source.get("counts") or {}
    require(counts.get("states") == len(states), f"State count mismatch: {counts.get('states')} vs {len(states)}")
    require(counts.get("provinces") == provinces, f"Province count mismatch: {counts.get('provinces')} vs {provinces}")
    require(counts.get("cities") == cities, f"City count mismatch: {counts.get('cities')} vs {cities}")
    require(counts.get("counties") == counties, f"County count mismatch: {counts.get('counties')} vs {counties}")
    organs = source.get("organs") or {}
    check_organ_template(organs, seen)
    print(
        f"Local government: passed ({len(states)} states, {provinces} provinces, {cities} cities "
        f"including {counties} counties; {len(seen) * len(organs['branches'])} local organs by template)"
    )


def check_organ_template(organs, division_ids):
    """地方机关的构词体例：模板必须能拼出中央现行全称，且称名覆盖只指向真实区划。"""
    require(isinstance(organs, dict) and organs, "Local directory is missing the organ template")
    prefix = organs.get("prefix")
    require(isinstance(prefix, str) and prefix.strip(), "Organ template needs a prefix")
    branches = organs.get("branches")
    require(isinstance(branches, list) and len(branches) == 3, "Organ template needs exactly three branches")
    keys = set()
    for item in branches:
        for key in ("key", "branch", "label", "prefix", "suffix"):
            require(isinstance(item.get(key), str) and item[key].strip(), f"Organ template branch missing {key}")
        require(item["key"] not in keys, f"Duplicate organ branch: {item['key']}")
        keys.add(item["key"])
        require(item["prefix"].startswith(prefix), f"Organ prefix must extend {prefix}: {item['prefix']}")
    central = organs.get("central") or {}
    for item in branches:
        require(central.get(item["key"]), f"Organ template missing central name for {item['key']}")
    entity = organs.get("entityNames") or {}
    require(isinstance(entity, dict), "entityNames must map division ID to a name")
    for division_id in entity:
        require(division_id in division_ids, f"Organ name override points at unknown division: {division_id}")


def check_organ_central(local, directory):
    """同一套模板必须拼出中央三个机关的现行全称，拼不出说明体例与既有设定脱节。"""
    organs = (local.get("source") or {}).get("organs") or {}
    tops = {item["branch"]: item["name"] for item in directory if item.get("depth") == 0}
    require(len(tops) == 3, f"Central directory should have three top-level organs, got {len(tops)}")
    for item in organs.get("branches") or []:
        expected = item["prefix"] + organs["central"][item["key"]] + item["suffix"]
        actual = tops.get(item["branch"])
        require(
            actual == expected,
            f"Organ template does not reproduce the central name for {item['branch']}: {expected} vs {actual}",
        )


def check_local_units(local, directory):
    """下设机构名单：层级合法、名称唯一、上级在本级名单内、对口中央机关确实存在。

    名单只给「机构名」，全称由「体系前缀 + 区划称名 + 机构名」拼出，所以这里校验的是名单与体例。
    """
    source = local.get("source") or {}
    units = source.get("units") or {}
    organs = source.get("organs") or {}
    groups = units.get("groups")
    require(isinstance(groups, list) and groups, "Local units are missing")
    counts = source.get("counts") or {}
    sizes = {
        "state": counts.get("states"),
        "province": counts.get("provinces"),
        "city": counts.get("cities") - counts.get("counties", 0),
        "county": counts.get("counties"),
    }
    directory_names = {item.get("name") for item in directory}
    branch_prefixes = {item.get("prefix") for item in organs.get("branches") or []}
    require(branch_prefixes, "Local units need the organ template to compose names")
    seen_keys = set()
    total = 0
    for group in groups:
        require(isinstance(group, dict), "Local unit group must be an object")
        for key in ("key", "branch", "prefix"):
            require(isinstance(group.get(key), str) and group[key].strip(), f"Local unit group is missing {key}")
        require(group["key"] not in seen_keys, f"Duplicate local unit group: {group['key']}")
        seen_keys.add(group["key"])
        require(group["branch"] in {"party", "government", "parliament"}, f"Unknown unit branch: {group['branch']}")
        require(
            any(name.endswith(group["prefix"]) for name in branch_prefixes),
            f"Unit prefix must continue an organ prefix: {group['prefix']}",
        )
        spec_all = group.get("organs")
        require(isinstance(spec_all, dict) and spec_all, f"Local unit group has no levels: {group['key']}")
        for level, spec in spec_all.items():
            require(level in sizes, f"Unknown unit level: {level}")
            require(isinstance(sizes.get(level), int), f"Missing division count for unit level: {level}")
            require(isinstance(spec, list) and spec, f"Empty unit list: {group['key']}/{level}")
            names = set()
            for unit in spec:
                require(isinstance(unit, dict), f"Unit must be an object: {group['key']}/{level}")
                for key in ("name", "duty", "kind"):
                    require(
                        isinstance(unit.get(key), str) and unit[key].strip(),
                        f"Unit is missing {key}: {group['key']}/{level}",
                    )
                require(unit["kind"] in {"常务机关", "工作部门", "单列"}, f"Unknown unit kind: {unit['name']}")
                require(unit["name"] not in names, f"Duplicate unit: {group['key']}/{level}/{unit['name']}")
                names.add(unit["name"])
                central = unit.get("central") or ""
                if central:
                    require(
                        central in directory_names,
                        f"Unit points at an unknown central organ: {unit['name']} → {central}",
                    )
            for unit in spec:
                parent = unit.get("parent") or ""
                if not parent:
                    continue
                require(parent in names, f"Unit parent is outside its own level: {unit['name']} → {parent}")
                require(parent != unit["name"], f"Unit cannot be its own parent: {unit['name']}")
            total += len(spec) * sizes[level]
    return {"groups": len(groups), "units": total}


class Resources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag in {"script", "img", "source", "link"}:
            self.paths.extend(values[key] for key in ("src", "href") if key in values)


def check_release_hygiene():
    """发布卫生：assets/ 只留线上运行所需，QA 截图归到 docs/preview，且部署工作流存在。

    这条检查的目的很具体：assets/preview 曾经混放 4.97 MB QA 截图，会被原样发到静态站；
    现在有了白名单打包，仍要在源头挡住，避免有人把验收图又塞回 assets/。
    """
    assets = ROOT / "assets"
    require(assets.is_dir(), "Missing assets/")
    require(not (assets / "preview").exists(), "assets/preview must be retired; QA screenshots belong in docs/preview")
    require((ROOT / "docs/preview").is_dir(), "QA screenshot archive is missing: docs/preview")
    for runtime_dir in ("assets/specimens", "assets/specimens/thumb", "assets/portraits"):
        require((ROOT / runtime_dir).is_dir(), f"Missing runtime asset directory: {runtime_dir}")
    qa = [
        path.relative_to(ROOT).as_posix()
        for path in assets.rglob("*")
        if path.is_file() and (re.match(r"(QA-|账号-)", path.name) or path.name == "overview.png")
    ]
    require(not qa, f"QA screenshots must not live under assets/: {', '.join(qa[:5])}")
    # 样张三件套：原图、缩略图、页面引用必须同时对得上
    for number in range(1, 13):
        stem = f"{number:02d}.png"
        require((assets / "specimens" / stem).is_file(), f"Missing specimen image: assets/specimens/{stem}")
        require((assets / "specimens" / "thumb" / stem).is_file(), f"Missing specimen thumbnail: assets/specimens/thumb/{stem}")
    standards = (assets / "standards.js").read_text(encoding="utf-8-sig")
    require("assets/specimens/" in standards, "Specimen gallery must read from assets/specimens")
    require("assets/preview" not in standards, "Specimen gallery still references the retired assets/preview")
    workflows = ROOT / ".github" / "workflows"
    require((workflows / "ci.yml").is_file(), "Missing CI workflow")
    deploy = (workflows / "deploy-pages.yml")
    require(deploy.is_file(), "Missing static deployment workflow: deploy-pages.yml")
    deploy_text = deploy.read_text(encoding="utf-8-sig")
    for needle in ("workflow_dispatch", "refs/heads/main", "check_repository.py", "release", "upload-pages-artifact", "deploy-pages"):
        require(needle in deploy_text, f"Deployment workflow is missing: {needle}")
    for forbidden in ("docs", "设计稿", "参考Demo", "tests", "src"):
        require(f" {forbidden} " in deploy_text or f"release/{forbidden}" in deploy_text,
                f"Deployment workflow must exclude the {forbidden}/ directory")
    print(f"Release hygiene: passed (QA archive docs/preview {len(list((ROOT / 'docs/preview').glob('*.png')))} files, "
          f"specimens {len(list((assets / 'specimens' / 'thumb').glob('*.png')))} thumbnails, deploy workflow present)")


def check_links():
    parser = Resources()
    parser.feed((ROOT / "index.html").read_text(encoding="utf-8-sig"))
    for reference in parser.paths:
        target = urlsplit(reference)
        if target.scheme or target.netloc or not target.path:
            continue
        relative = unquote(target.path).lstrip("/")
        path = (ROOT / relative).resolve()
        require(path.is_relative_to(ROOT) and path.is_file(), f"Missing/escaping site resource: {reference}")
    docs = [ROOT / name for name in ("README.md", "CONTRIBUTING.md", "AGENTS.md")]
    docs.extend((ROOT / "docs").glob("*.md"))
    for doc in docs:
        for reference in re.findall(r"\[[^\]]+\]\(([^\s)]+)\)", doc.read_text(encoding="utf-8")):
            target = urlsplit(reference)
            if target.scheme or target.netloc or not target.path:
                continue
            path = (doc.parent / unquote(target.path)).resolve()
            require(path.is_relative_to(ROOT) and path.exists(), f"Broken documentation link in {doc.name}: {reference}")
    print("Local resources/documentation links: passed")


def reproduce():
    relative_sources = [
        "tools/build_directory.py",
        "tools/build_presentation.py",
        "tools/build_content.py",
        "tools/build_local_government.py",
        "tools/build_warships.mjs",
        "tools/build_downloads.py",
        "tools/build_colors.py",
        "data/colors.json",
        "data/presentation.json",
        "data/import-profiles.json",
        "data/curated.json",
        "data/local-government-aliases.json",
        "data/local-government-organs.json",
        "data/local-government-units.json",
        "data/warships-source.json",
        "data/content/documents.json",
        "data/content/review.json",
        "设计稿/源文件/天华帝国党政议机构职责名录.docx",
        "设计稿/源文件/天华帝国党政议机构名录.docx",
        "设计稿/源文件/天华帝国行政区划名录（含辖市）.docx",
    ]
    relative_sources.extend(
        sorted(str(path.relative_to(ROOT)) for path in (ROOT / "data" / "content" / "chapters").glob("*.json"))
    )
    relative_sources.extend(
        sorted(str(path.relative_to(ROOT)) for path in (ROOT / "downloads").rglob("*") if path.is_file())
    )
    with tempfile.TemporaryDirectory(prefix="tianhua-repository-check-") as name:
        temporary = Path(name)
        for relative in relative_sources:
            destination = temporary / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / relative, destination)
        (temporary / "assets").mkdir(parents=True, exist_ok=True)
        run([sys.executable, str(temporary / "tools/build_directory.py")], cwd=temporary)
        run([sys.executable, str(temporary / "tools/build_presentation.py")], cwd=temporary)
        run([sys.executable, str(temporary / "tools/build_content.py")], cwd=temporary)
        run([sys.executable, str(temporary / "tools/build_local_government.py")], cwd=temporary)
        run(["node", str(temporary / "tools/build_warships.mjs")], cwd=temporary)
        run([sys.executable, str(temporary / "tools/build_downloads.py")], cwd=temporary)
        run([sys.executable, str(temporary / "tools/build_colors.py")], cwd=temporary)
        for relative in ("assets/data.js", "assets/directory.js", "assets/overview.js", "assets/presentation.js", "assets/content.js", "assets/local-government.js", "assets/warships.js", "assets/downloads-data.js", "assets/colors-data.js"):
            # Compare normalized text so a platform's newline convention does not change the result.
            expected = (temporary / relative).read_text(encoding="utf-8")
            actual = (ROOT / relative).read_text(encoding="utf-8-sig")
            require(actual == expected, f"Generated file is stale: {relative}; run python tools/build_directory.py 与 tools/build_content.py")
    print("Source DOCX cross-check / generated output reproducibility: passed")


def main():
    require(sys.version_info >= (3, 11), "Python 3.11+ required")
    node = shutil.which("node")
    require(node, "Node.js 22+ required for JavaScript checks")
    version = run([node, "--version"]).strip()
    require(int(version.removeprefix("v").split(".")[0]) >= 22, "Node.js 22+ required")
    check_tracked_hygiene()
    paths = list(files())
    scripts = 0
    for path in paths:
        if path.suffix not in TEXT_SUFFIXES:
            continue
        text = path.read_text(encoding="utf-8-sig")
        require("\x00" not in text, f"NUL in text: {path.relative_to(ROOT)}")
        for pattern in KEY_PATTERNS:
            require(not pattern.search(text), f"Possible committed credential: {path.relative_to(ROOT)}")
        if path.suffix == ".py":
            ast.parse(text, filename=str(path))
        elif path.suffix in {".js", ".mjs"}:
            run([node, "--check", str(path)])
            scripts += 1
        elif path.suffix == ".json":
            json.loads(text)
    print(f"Text / credential-pattern / Python / JavaScript syntax: passed ({scripts} JavaScript files)")
    check_release_hygiene()
    check_links()
    run([sys.executable, "-m", "unittest", "discover", "-s", "tests", "-p", "test_*.py"])
    print("Import rules: passed (unittest discover)")
    directory = assignment(ROOT / "assets/directory.js", "PORTAL_DIRECTORY")
    check_records(directory, assignment(ROOT / "assets/data.js", "PORTAL_DATA"))
    warship_snapshot = json.loads((ROOT / "data/warships-source.json").read_text(encoding="utf-8-sig"))
    check_warships(warship_snapshot, assignment(ROOT / "assets/warships.js", "PORTAL_WARSHIPS"), directory)
    local = assignment(ROOT / "assets/local-government.js", "PORTAL_LOCAL")
    check_local_government(local)
    check_organ_central(local, directory)
    print("Local organ template: passed (3 branches, template reproduces the central names)")
    unit_stats = check_local_units(local, directory)
    print(
        f"Local units: passed ({unit_stats['groups']} branch list(s), "
        f"{unit_stats['units']} subordinate units by template)"
    )
    print(run([node, str(ROOT / "tools/check_assets.mjs")]).strip())
    reproduce()
    print("Repository checks: all passed; browser UI checks remain a manual responsibility.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, SyntaxError, KeyError, TypeError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        raise SystemExit(1)
