"""正文源的规则测试：逐字职责、分句取用与内容指纹。

运行：python -m unittest discover -s tests -p "test_*.py"
"""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import build_content as bc  # noqa: E402

RECORDS = {
    "finance": {"id": "finance", "name": "财政部", "branch": "government", "parent": "state-council",
                "duty": "统筹国家财政收支与预算；拟订财政政策与税收政策；管理政府债务与会计事务。"},
    "p-one": {"id": "p-one", "name": "天华帝国最高人民议会法制委员会", "branch": "parliament", "parent": "parliament",
              "duty": "统一审议法律草案。"},
}


def resolver():
    return bc.Resolver(RECORDS)


class EntryTests(unittest.TestCase):
    def test_bare_id_takes_the_record_verbatim(self):
        entry = resolver().resolve("finance", "测试")
        self.assertEqual(entry["duty"], RECORDS["finance"]["duty"])
        self.assertEqual(entry["name"], "财政部")
        self.assertEqual(entry["source"], "dutyRef")

    def test_clause_slice_keeps_official_wording(self):
        entry = resolver().resolve({"org": "finance", "clauses": [2, 3]}, "测试")
        self.assertEqual(entry["duty"], "拟订财政政策与税收政策；管理政府债务与会计事务。")

    def test_single_clause(self):
        entry = resolver().resolve({"org": "finance", "clauses": 1}, "测试")
        self.assertEqual(entry["duty"], "统筹国家财政收支与预算。")

    def test_short_name_override_is_allowed(self):
        entry = resolver().resolve({"org": "p-one", "name": "法制委员会"}, "测试")
        self.assertEqual(entry["name"], "法制委员会")

    def test_author_text_is_marked_and_kept(self):
        entry = resolver().resolve({"org": "finance", "duty": "作者概括的一段制度解释文字。"}, "测试")
        self.assertEqual(entry["source"], "author")
        self.assertEqual(entry["duty"], "作者概括的一段制度解释文字。")

    def test_clause_range_out_of_bounds(self):
        with self.assertRaises(SystemExit) as caught:
            resolver().resolve({"org": "finance", "clauses": [3, 5]}, "测试")
        message = str(caught.exception)
        self.assertIn("超出范围", message)
        self.assertIn("3 个分句", message)

    def test_unknown_id_is_reported_with_location(self):
        with self.assertRaises(SystemExit) as caught:
            resolver().resolve("no-such-org", "chapters/x.json groups[0]")
        message = str(caught.exception)
        self.assertIn("chapters/x.json groups[0]", message)
        self.assertIn("no-such-org", message)

    def test_duty_and_clauses_are_exclusive(self):
        with self.assertRaises(SystemExit) as caught:
            resolver().resolve({"org": "finance", "duty": "作者文字一段用于测试。", "clauses": [1]}, "测试")
        self.assertIn("只能取其一", str(caught.exception))

    def test_unknown_field_is_rejected(self):
        with self.assertRaises(SystemExit) as caught:
            resolver().resolve({"org": "finance", "dutyref": [1]}, "测试")
        self.assertIn("无法识别的字段", str(caught.exception))

    def test_empty_override_name_is_rejected(self):
        with self.assertRaises(SystemExit) as caught:
            resolver().resolve({"org": "finance", "name": " "}, "测试")
        self.assertIn("name 不能为空", str(caught.exception))

    def test_children_are_resolved_recursively(self):
        entry = resolver().resolve({"org": "finance", "children": ["p-one"]}, "测试")
        self.assertEqual(entry["children"][0]["name"], "天华帝国最高人民议会法制委员会")


class ChapterTests(unittest.TestCase):
    def test_anchor_must_match_file_name(self):
        with tempfile.TemporaryDirectory() as name:
            directory = Path(name)
            (directory / "administration.json").write_text(json.dumps({
                "anchor": "party", "title": "章", "kind": "K", "paras": ["一段正文文字内容。"]}, ensure_ascii=False),
                encoding="utf-8")
            original = bc.CHAPTER_DIR
            bc.CHAPTER_DIR = directory
            try:
                with self.assertRaises(SystemExit) as caught:
                    bc.load_chapters()
            finally:
                bc.CHAPTER_DIR = original
        self.assertIn("anchor 应为「administration」", str(caught.exception))

    def test_prose_length_is_guarded(self):
        path = Path("x.json")
        with self.assertRaises(SystemExit) as caught:
            bc.build_chapter(path, {"anchor": "x", "title": "章", "kind": "K", "paras": ["短"]}, "01", resolver())
        self.assertIn("长度", str(caught.exception))

    def test_unknown_orgs_id_is_reported(self):
        path = Path("x.json")
        with self.assertRaises(SystemExit) as caught:
            bc.build_chapter(path, {"anchor": "x", "title": "章", "kind": "K", "paras": ["一段正文文字内容。"],
                                   "orgs": ["ghost"]}, "01", resolver())
        self.assertIn("ghost", str(caught.exception))

    def test_document_must_reference_known_chapters(self):
        with tempfile.TemporaryDirectory() as name:
            config = Path(name) / "documents.json"
            config.write_text(json.dumps({
                "source": "《测试》",
                "documents": [{"slug": "governance", "kind": "国家制度", "title": "题", "subtitle": "副", "lead": "引",
                               "chapters": [{"chapter": "ghost", "no": "01"}]}],
            }, ensure_ascii=False), encoding="utf-8")
            original = bc.DOCUMENTS_JSON
            bc.DOCUMENTS_JSON = config
            try:
                with self.assertRaises(SystemExit) as caught:
                    bc.load_documents({"real": (Path("real.json"), {})}, resolver())
            finally:
                bc.DOCUMENTS_JSON = original
        self.assertIn("未知章节", str(caught.exception))


class FingerprintTests(unittest.TestCase):
    def test_layout_changes_do_not_change_the_fingerprint(self):
        plain = dict(RECORDS["finance"])
        spaced = dict(plain, duty="统筹国家财政收支与预算；\u3000拟订财政政策与税收政策；\n管理政府债务与会计事务。")
        self.assertEqual(bc.fingerprint(plain), bc.fingerprint(spaced))

    def test_duty_change_changes_the_fingerprint(self):
        changed = dict(RECORDS["finance"], duty="统筹国家财政收支与预算；拟订财政政策与税收政策；管理政府债务。")
        self.assertNotEqual(bc.fingerprint(RECORDS["finance"]), bc.fingerprint(changed))

    def test_parent_change_changes_the_fingerprint(self):
        moved = dict(RECORDS["finance"], parent="government")
        self.assertNotEqual(bc.fingerprint(RECORDS["finance"]), bc.fingerprint(moved))

    def test_committed_baseline_covers_every_reference(self):
        baseline = json.loads((ROOT / "data/content/review.json").read_text(encoding="utf-8"))
        records = bc.load_directory()
        chapters = bc.load_chapters()
        references = bc.Resolver(records)
        bc.load_documents(chapters, references)
        missing = {org_id for org_id, _ in references.refs if org_id not in baseline["fingerprints"]}
        self.assertEqual(missing, set(), f"复核基线缺少机构：{sorted(missing)}")


if __name__ == "__main__":
    unittest.main()
