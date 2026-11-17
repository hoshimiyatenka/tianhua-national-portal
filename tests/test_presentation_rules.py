"""公开摘要的签署规则测试：状态、基线、漂移识别。

运行：python -m unittest discover -s tests -p "test_*.py"
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import build_presentation as bp  # noqa: E402

SUMMARY = "帝国党为执政党，党中央委员会是其最高机关，负责议政、荐才、组织民众。"
ITEMS = {
    "party": {"summary": SUMMARY, "source": "editorial"},
    "excerpt-only": {"summary": "由国家统计局发布，内容取自职责原文的摘录。", "source": "excerpt"},
}
BY_ID = {
    "party": {"id": "party", "name": "天华帝国帝国党中央委员会"},
    "excerpt-only": {"id": "excerpt-only", "name": "某直属机构"},
}


def config(review: str, **reviewed) -> dict:
    return {"version": "2026-11-17", "review": review, "reviewed": reviewed}


class FingerprintTests(unittest.TestCase):
    def test_whitespace_and_layout_do_not_change_the_digest(self):
        self.assertEqual(bp.fingerprint(SUMMARY), bp.fingerprint("  " + SUMMARY.replace("，", "，\u3000") + "\n"))

    def test_one_character_changes_the_digest(self):
        self.assertNotEqual(bp.fingerprint(SUMMARY), bp.fingerprint(SUMMARY.replace("执政党", "执政政党")))


class ReviewGateTests(unittest.TestCase):
    def test_unknown_state_is_rejected(self):
        with self.assertRaises(SystemExit) as caught:
            bp.review_gate(config("approved"), ITEMS, BY_ID, False)
        self.assertIn("review 取值无效", str(caught.exception))

    def test_pending_owner_passes_without_baseline(self):
        state, public = bp.review_gate(config("pending-owner"), ITEMS, BY_ID, False)
        self.assertEqual(state, "pending-owner")
        self.assertEqual(public, {})

    def test_signed_without_meta_fails(self):
        with self.assertRaises(SystemExit) as caught:
            bp.review_gate(config("signed"), ITEMS, BY_ID, False)
        self.assertIn("缺少 reviewed.date 或 reviewed.by", str(caught.exception))

    def test_signed_without_baseline_fails(self):
        cfg = config("signed", date="2026-11-17", by="repository-owner")
        with self.assertRaises(SystemExit) as caught:
            bp.review_gate(cfg, ITEMS, BY_ID, False)
        self.assertIn("没有签署基线", str(caught.exception))

    def test_signed_with_matching_baseline_passes(self):
        cfg = config(
            "signed",
            date="2026-11-17",
            by="repository-owner",
            scope="人工摘要 1 条",
            fingerprints={"party": bp.fingerprint(SUMMARY)},
        )
        state, public = bp.review_gate(cfg, ITEMS, BY_ID, False)
        self.assertEqual(state, "signed")
        self.assertEqual(public["date"], "2026-11-17")
        self.assertEqual(public["by"], "repository-owner")
        self.assertNotIn("fingerprints", public)

    def test_edited_summary_after_signing_fails(self):
        cfg = config(
            "signed",
            date="2026-11-17",
            by="repository-owner",
            fingerprints={"party": bp.fingerprint(SUMMARY)},
        )
        changed = {"party": {"summary": SUMMARY.replace("执政党", "执政政党"), "source": "editorial"}}
        with self.assertRaises(SystemExit) as caught:
            bp.review_gate(cfg, changed, BY_ID, False)
        message = str(caught.exception)
        self.assertIn("天华帝国帝国党中央委员会（party）", message)
        self.assertIn("与签署时不符", message)

    def test_excerpt_items_are_not_part_of_the_baseline(self):
        cfg = config("signed", date="2026-11-17", by="repository-owner", fingerprints={"party": bp.fingerprint(SUMMARY)})
        state, _ = bp.review_gate(cfg, ITEMS, BY_ID, False)
        self.assertEqual(state, "signed")

    def test_committed_config_is_signed_with_complete_baseline(self):
        import json

        payload = json.loads((ROOT / "data/presentation.json").read_text(encoding="utf-8"))
        self.assertEqual(payload["review"], "signed")
        reviewed = payload["reviewed"]
        self.assertRegex(reviewed["date"], r"^\d{4}-\d{2}-\d{2}$")
        self.assertTrue(reviewed["by"])
        editorial = {key: value for key, value in payload["items"].items() if value.get("summary")}
        self.assertEqual(set(reviewed["fingerprints"]), set(editorial))
        for key, value in editorial.items():
            self.assertEqual(reviewed["fingerprints"][key], bp.fingerprint(value["summary"]), key)


if __name__ == "__main__":
    unittest.main()
