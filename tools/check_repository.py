#!/usr/bin/env python3
"""Check repository contracts and reproduce generated files in isolation.

Uses only Python's standard library plus Node.js. Does not rewrite project data.
"""

from __future__ import annotations

import ast
from collections import Counter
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
TEXT_SUFFIXES = {".md", ".py", ".mjs", ".js", ".css", ".html", ".json", ".yml", ".yaml", ".bat"}
KEY_PATTERNS = [
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{40,}\b"),
    re.compile(r"\bsk-(?:proj-)?[A-Za-z0-9_-]{40,}\b"),
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
]


def require(condition, message):
    if not condition:
        raise ValueError(message)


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


class Resources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag in {"script", "img", "source", "link"}:
            self.paths.extend(values[key] for key in ("src", "href") if key in values)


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
        "data/presentation.json",
        "data/import-profiles.json",
        "data/curated.json",
        "data/content/documents.json",
        "data/content/review.json",
        "设计稿/源文件/天华帝国党政议机构职责名录.docx",
        "设计稿/源文件/天华帝国党政议机构名录.docx",
    ]
    relative_sources.extend(
        sorted(str(path.relative_to(ROOT)) for path in (ROOT / "data" / "content" / "chapters").glob("*.json"))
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
        for relative in ("assets/data.js", "assets/directory.js", "assets/overview.js", "assets/presentation.js", "assets/content.js"):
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
    check_links()
    run([sys.executable, "-m", "unittest", "discover", "-s", "tests", "-p", "test_*.py"])
    print("Import rules: passed (unittest discover)")
    check_records(assignment(ROOT / "assets/directory.js", "PORTAL_DIRECTORY"), assignment(ROOT / "assets/data.js", "PORTAL_DATA"))
    print(run([node, str(ROOT / "tools/check_assets.mjs")]).strip())
    reproduce()
    print("Repository checks: all passed; browser UI checks remain a manual responsibility.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, SyntaxError, KeyError, TypeError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        raise SystemExit(1)
