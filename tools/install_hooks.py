#!/usr/bin/env python3
"""Install hooks through this repository's local Git config only."""

from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")


top = git("rev-parse", "--show-toplevel")
if top.returncode or Path(top.stdout.strip()).resolve() != ROOT:
    raise SystemExit("Initialize/clone this website repository before installing its hooks.")
current = git("config", "--get", "core.hooksPath")
if current.returncode == 0 and current.stdout.strip() not in {"", ".githooks"}:
    raise SystemExit("An existing hooks path is configured; preserve it and integrate manually.")
result = git("config", "--local", "core.hooksPath", ".githooks")
if result.returncode:
    print(result.stderr, file=sys.stderr)
    raise SystemExit(result.returncode)
for path in (ROOT / ".githooks").iterdir():
    if path.is_file():
        path.chmod(path.stat().st_mode | 0o111)
print("Installed repository-local hooks: .githooks (global Git config unchanged)")
