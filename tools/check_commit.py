#!/usr/bin/env python3
"""Validate a commit message, a commit-msg file, or a GitHub event payload."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import sys

HEADER = re.compile(
    r"^(feat|fix|data|docs|style|refactor|test|build|ci|chore|perf|revert)"
    r"(?:\([a-z0-9][a-z0-9/-]*\))?!?: ([^\s].*)$"
)
VAGUE = {"update", "updates", "fix", "wip", "tmp", "修改", "更新", "测试"}


def validate(message: str, allow_git_revert: bool = True) -> None:
    lines = message.splitlines()
    title = lines[0] if lines else ""
    if not title or len(title) > 100 or title != title.rstrip():
        raise ValueError("标题不能为空、不能有尾随空白，且不得超过 100 个字符")
    if (
        allow_git_revert
        and re.fullmatch(r'Revert ".+"', title)
        and re.search(r"^This reverts commit [0-9a-f]{40,64}\.$", message, re.MULTILINE)
    ):
        return
    match = HEADER.fullmatch(title)
    if not match:
        raise ValueError("标题须为 type(scope): 摘要；破坏性修改可使用 !")
    summary = match.group(2)
    if len(summary) < 4 or summary.casefold() in VAGUE:
        raise ValueError("摘要需具体描述修改对象与结果，不使用模糊占位内容")


def event_messages(path: Path) -> list[tuple[str, str, bool]]:
    event = json.loads(path.read_text(encoding="utf-8"))
    if "pull_request" in event:
        return [("PR title", event["pull_request"]["title"], False)]
    commits = event.get("commits") or []
    if not commits and event.get("head_commit"):
        commits = [event["head_commit"]]
    return [
        (f"commit {commit.get('id', '')[:12]}", commit["message"], True)
        for commit in commits
    ]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--message")
    source.add_argument("--commit-file", type=Path)
    source.add_argument("--event", type=Path)
    args = parser.parse_args()
    if args.message is not None:
        messages = [("message", args.message, True)]
    elif args.commit_file:
        text = args.commit_file.read_text(encoding="utf-8-sig")
        text = "\n".join(line for line in text.splitlines() if not line.startswith("#"))
        messages = [("commit message", text, True)]
    else:
        messages = event_messages(args.event)
    for label, message, allow_revert in messages:
        try:
            validate(message, allow_revert)
        except ValueError as exc:
            print(f"FAIL {label}: {exc}", file=sys.stderr)
            return 1
    print(f"Commit/PR convention: passed ({len(messages)} message(s))")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
