#!/usr/bin/env python3
"""Local convenience guard; GitHub protection is configured separately."""

import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]

for line in sys.stdin:
    fields = line.split()
    if len(fields) != 4:
        continue
    local_ref, local_sha, remote_ref, remote_sha = fields
    existing_main = remote_ref == "refs/heads/main" and any(c != "0" for c in remote_sha)
    if existing_main and os.environ.get("PORTAL_ALLOW_MAIN_PUSH") != "1":
        print("Direct push to existing main is blocked locally. Use a short branch and PR.", file=sys.stderr)
        print("Authorized initialization/emergency exceptions are documented in docs/GitHub仓库管理.md.", file=sys.stderr)
        raise SystemExit(1)

raise SystemExit(subprocess.run([sys.executable, str(ROOT / "tools/check_repository.py")], cwd=ROOT).returncode)
