"""导入规则的单元测试：层级、异常诊断与两文档校验。

运行：python -m unittest discover -s tests -p "test_*.py"
"""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import build_directory as bd  # noqa: E402

SECTIONS = {"一、党": "party", "二、政": "government"}
PROFILE = {"dutyIndents": [283], "levels": {"0": 0, "397": 2, "737": 3}}


def parse(stream):
    return bd.parse_paragraphs(stream, PROFILE, SECTIONS, source="<测试>")


class ParseTreeTests(unittest.TestCase):
    def test_builds_contiguous_tree(self):
        records, anomalies = parse([
            (0, "一、党"),
            (0, "党中央委员会　掌议政"),
            (0, "常委会　闭会期间行使职权"),
            (397, "组织部　掌干部"),
            (283, "补充职责说明"),
            (737, "干部局　承办具体事项"),
        ])
        self.assertEqual(anomalies, [])
        self.assertEqual([r["depth"] for r in records], [0, 1, 2, 3])
        self.assertEqual(records[0]["parent_index"], None)
        self.assertEqual(records[3]["parent_index"], 2)
        self.assertEqual(records[2]["duty"], "掌干部 补充职责说明")
        self.assertEqual(records[3]["duty"], "承办具体事项")

    def test_depth_jump_stops_with_location(self):
        with self.assertRaises(SystemExit) as caught:
            parse([
                (0, "一、党"),
                (0, "党中央委员会　掌议政"),
                (737, "干部局　承办具体事项"),
            ])
        message = str(caught.exception)
        self.assertIn("第 2 个段落", message)
        self.assertIn("缺少第 2 层上级", message)

    def test_unknown_indent_is_reported_not_guessed(self):
        records, anomalies = parse([
            (0, "一、党"),
            (0, "党中央委员会　掌议政"),
            (500, "某未登记机关　职责"),
        ])
        self.assertEqual(len(records), 1)
        self.assertEqual(len(anomalies), 1)
        self.assertEqual(anomalies[0]["indent"], 500)
        self.assertIn("某未登记机关", anomalies[0]["text"])

    def test_missing_section_marker(self):
        with self.assertRaises(SystemExit) as caught:
            parse([(0, "标题"), (0, "正文")])
        self.assertIn("未识别到任何章节标记", str(caught.exception))

    def test_only_unknown_indents(self):
        with self.assertRaises(SystemExit) as caught:
            parse([(0, "一、党"), (500, "某机关　职责")])
        self.assertIn("没有解析到机构节点", str(caught.exception))


class PairValidationTests(unittest.TestCase):
    def test_reports_first_mismatched_node(self):
        duty = [{"name": "甲", "depth": 0, "branch": "party", "order": 0}]
        names = [{"name": "乙", "depth": 0, "branch": "party", "order": 0}]
        with self.assertRaises(SystemExit) as caught:
            bd.validate_pair(duty, names)
        message = str(caught.exception)
        self.assertIn("第 0 个节点", message)
        self.assertIn("职责=甲/0/party", message)
        self.assertIn("名录=乙/0/party", message)

    def test_reports_count_mismatch(self):
        duty = [{"name": "甲", "depth": 0, "branch": "party", "order": 0}]
        with self.assertRaises(SystemExit) as caught:
            bd.validate_pair(duty, [])
        self.assertIn("文档节点数不一致", str(caught.exception))


class ProfileTests(unittest.TestCase):
    def test_repository_profile_is_loadable(self):
        sections, profiles = bd.load_profiles()
        self.assertEqual(sections.get("一、党"), "party")
        for key in ("duty", "names"):
            self.assertIn(key, profiles)
            self.assertTrue(profiles[key]["levels"])
            self.assertTrue(profiles[key]["file"])

    def test_unknown_indent_never_rounds(self):
        _, profiles = bd.load_profiles()
        levels = {int(key): value for key, value in profiles["duty"]["levels"].items()}
        self.assertNotIn(999, levels)


if __name__ == "__main__":
    unittest.main()
