#!/usr/bin/env python3
"""Generate the local government directory from the administrative division docx.

Usage:
    python tools/build_local_government.py

Source:
    设计稿/源文件/天华帝国行政区划名录（含辖市）.docx

Output:
    assets/local-government.js   州、省、市三级区划，按需加载

The source has no headings and no tables; every level is expressed by paragraph
indent. Indents are asserted, not guessed: a Word re-save that shifts a level
fails the build instead of silently dropping a branch.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path
import xml.etree.ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
ROOT = Path(__file__).resolve().parents[1]
SOURCE_DOC = ROOT / "设计稿" / "源文件" / "天华帝国行政区划名录（含辖市）.docx"
ALIAS_DOC = ROOT / "data" / "local-government-aliases.json"
ORGANS_DOC = ROOT / "data" / "local-government-organs.json"
UNITS_DOC = ROOT / "data" / "local-government-units.json"
OUTPUT_JS = ROOT / "assets" / "local-government.js"

SOURCE_NAME = "《天华帝国行政区划名录（含辖市）》"

# 源文件只有这四种缩进：283 州简况、340 州治名与章节标记、680 州治简况与省条目、1020 省属市名单
INDENT_NOTE = 283
INDENT_NAME = 340
INDENT_ENTRY = 680
INDENT_LIST = 1020
INDENTS = {0, INDENT_NOTE, INDENT_NAME, INDENT_ENTRY, INDENT_LIST}

PROVINCE_MARKER = "所属各省"
CAPITAL = "天京"

CHAPTER = re.compile(r"^(\d+)[\u3000 ]+(\S.*)$")
CENTER = re.compile(r"^行政中心：([^。]+)。所属市：(.+)$")
CITY_SUFFIX = ("市", "县")

# 源文件实测口径；生成前逐项断言，任何一项不符就停下来看源文件改了什么
EXPECTED = {
    "states": 227,
    "provinces": 1225,
    "cities": 11983,
    "counties": 8,
    "state_seats": 226,
}

# 全局同名的市（州治、省行政中心、省属市名单三处合并计算）。源文件改名后若与此不符，
# 先核对再更新本表与 docs/地方政府名录第一版实施方案.md，不要直接放宽断言。
EXPECTED_DUPLICATE_CITIES = {"朝歌市", "天江市", "天河市", "天台市"}


def text_of(element: ET.Element) -> str:
    return "".join(node.text or "" for node in element.iter(W + "t")).strip()


def paragraphs(path: Path):
    if not path.exists():
        raise SystemExit(f"找不到源文件：{path}")
    with zipfile.ZipFile(path) as archive:
        root = ET.fromstring(archive.read("word/document.xml"))
    body = root.find(W + "body")
    for paragraph in body.findall(W + "p"):
        # 全角空格是「省名　　说明」的分隔符，不能被空白归一化吃掉，只折叠半角空格
        text = re.sub(r"[ \t]{2,}", " ", text_of(paragraph).replace("\x0b", " ")).strip()
        if not text:
            continue
        ppr = paragraph.find(W + "pPr")
        indent = 0
        if ppr is not None:
            element = ppr.find(W + "ind")
            if element is not None:
                indent = int(element.get(W + "left", "0") or 0)
        yield indent, text


def split_entry(text: str):
    """省条目写作「省名　　说明」，说明可缺。"""
    for separator in ("\u3000", " "):
        if separator in text:
            head, tail = text.split(separator, 1)
            return head.strip(), tail.strip()
    return text.strip(), ""


def parse(source: Path):
    states = []
    state = None
    province = None
    section = None  # None=州治段，'provinces'=省段
    anomalies = []

    for index, (indent, text) in enumerate(paragraphs(source)):
        if indent not in INDENTS:
            anomalies.append({"index": index, "indent": indent, "text": text[:40]})
            continue

        if indent == 0:
            match = CHAPTER.match(text)
            if not match:
                continue  # 书名与副题
            state = {
                "number": int(match.group(1)),
                "name": match.group(2).strip(),
                "note": "",
                "seat": None,
                "seat_note": "",
                "provinces": [],
            }
            states.append(state)
            province = None
            section = None
            continue

        if state is None:
            anomalies.append({"index": index, "indent": indent, "text": text[:40]})
            continue

        if indent == INDENT_NOTE:
            state["note"] = text
            continue

        if indent == INDENT_NAME:
            if text == PROVINCE_MARKER:
                section = "provinces"
            else:
                if state["seat"]:
                    anomalies.append({"index": index, "indent": indent, "text": text[:40]})
                    continue
                state["seat"] = text
                section = "seat"
            continue

        if indent == INDENT_ENTRY:
            if section == "provinces":
                name, note = split_entry(text)
                province = {"name": name, "note": note, "center": "", "cities": []}
                state["provinces"].append(province)
            else:
                state["seat_note"] = text
            continue

        if indent == INDENT_LIST:
            if province is None:
                anomalies.append({"index": index, "indent": indent, "text": text[:40]})
                continue
            match = CENTER.match(text)
            if not match:
                anomalies.append({"index": index, "indent": indent, "text": text[:40]})
                continue
            province["center"] = match.group(1).strip().rstrip("。")
            province["cities"] = [
                token.strip().rstrip("。")
                for token in match.group(2).split("、")
                if token.strip()
            ]

    if anomalies:
        detail = "；".join(f"第 {item['index']} 段缩进 {item['indent']}「{item['text']}」" for item in anomalies[:5])
        raise SystemExit(f"源文件出现未登记的缩进或结构（{len(anomalies)} 处）：{detail}")
    return states


def digest(value: str, size: int = 10) -> str:
    return hashlib.sha1(value.encode("utf-8")).hexdigest()[:size]


def load_aliases():
    """改名后保留旧 ID 的登记表。路径解析不到即失败，不静默丢弃旧链接。"""
    if not ALIAS_DOC.exists():
        raise SystemExit(f"找不到别名登记表：{ALIAS_DOC}")
    config = json.loads(ALIAS_DOC.read_text(encoding="utf-8"))
    entries = config.get("entries") or []
    seen = set()
    for entry in entries:
        for key in ("id", "level", "path"):
            if not entry.get(key):
                raise SystemExit(f"别名条目缺少 {key}：{entry}")
        if entry["level"] not in {"state", "province", "city"}:
            raise SystemExit(f"别名条目层级非法：{entry}")
        if not isinstance(entry["path"], list) or not entry["path"]:
            raise SystemExit(f"别名条目路径为空：{entry}")
        if entry["id"] in seen:
            raise SystemExit(f"别名 ID 重复：{entry['id']}")
        seen.add(entry["id"])
    return entries


def load_organs():
    """地方三级机关的构词体例。名称不逐条落盘，页面按同一模板拼出，改体例只改这一份。"""
    if not ORGANS_DOC.exists():
        raise SystemExit(f"找不到机关体例表：{ORGANS_DOC}")
    config = json.loads(ORGANS_DOC.read_text(encoding="utf-8"))
    prefix = config.get("prefix") or ""
    if not prefix:
        raise SystemExit("机关体例缺少全局前缀")
    branches = config.get("branches") or []
    if len(branches) != 3:
        raise SystemExit(f"机关体例应有三套（党、政、议），实际 {len(branches)} 套")
    seen_key = set()
    seen_branch = set()
    for item in branches:
        for key in ("key", "branch", "label", "prefix", "suffix"):
            if not item.get(key):
                raise SystemExit(f"机关体例条目缺少 {key}：{item}")
        if item["key"] in seen_key:
            raise SystemExit(f"机关体例 key 重复：{item['key']}")
        if item["branch"] in seen_branch:
            raise SystemExit(f"机关体例体系重复：{item['branch']}")
        if not item["prefix"].startswith(prefix):
            raise SystemExit(f"机关前缀未接全局前缀：{item['prefix']}")
        if item["suffix"].startswith(prefix):
            raise SystemExit(f"机关后缀异常：{item['suffix']}")
        seen_key.add(item["key"])
        seen_branch.add(item["branch"])
    central = config.get("central") or {}
    for item in branches:
        if not central.get(item["key"]):
            raise SystemExit(f"机关体例缺少中央对应称名：{item['key']}")
    entity = config.get("entityNames") or {}
    if not isinstance(entity, dict):
        raise SystemExit("entityNames 应为「区划 ID → 称名」的对象")
    return config


def assign_ids(states, aliases):
    """ID 只由名称决定：州改省名不会牵连下辖市的旧链接。"""
    city_names = Counter()
    for state in states:
        if state["seat"]:
            city_names[state["seat"]] += 1
        for province in state["provinces"]:
            if province["center"]:
                city_names[province["center"]] += 1
            for city in province["cities"]:
                city_names[city] += 1

    used = set()

    def claim(candidate):
        value = candidate
        suffix = 2
        while value in used:
            value = f"{candidate}-{suffix}"
            suffix += 1
        used.add(value)
        return value

    for state in states:
        state["id"] = claim(f"s-{digest('state|' + state['name'])}")
        if state["seat"]:
            state["seat_id"] = claim(f"c-{digest('city|' + state['seat'])}")
            state["seat_kind"] = "省级市"
        for province in state["provinces"]:
            province["id"] = claim(f"p-{digest('province|' + province['name'])}")
            ids = []
            for name in ([province["center"]] if province["center"] else []) + province["cities"]:
                # 同名市（如天河市）把上级名并入散列，其余只认市名
                raw = f"city|{state['name']}|{name}" if city_names[name] > 1 else f"city|{name}"
                ids.append(claim(f"c-{digest(raw)}"))
            province["city_ids"] = ids

    # 旧 ID 回归：登记表里的路径必须能解析，且不得覆盖其他实体
    index = {}
    for state in states:
        index[("state", (state["name"],))] = state
        if state["seat"]:
            index[("city", (state["name"], state["seat"]))] = ("state-seat", state)
        for province in state["provinces"]:
            index[("province", (state["name"], province["name"]))] = province
            if province["center"]:
                index[("city", (state["name"], province["name"], province["center"]))] = ("order", province, 0)
            for offset, name in enumerate(province["cities"], start=1 if province["center"] else 0):
                index[("city", (state["name"], province["name"], name))] = ("order", province, offset)

    for entry in aliases:
        key = (entry["level"], tuple(entry["path"]))
        target = index.get(key)
        if target is None:
            raise SystemExit(f"别名路径在源文件中不存在：{entry['path']}")
        holder = target[1] if isinstance(target, tuple) else target
        if entry["level"] == "state":
            current = holder["id"]
        elif entry["level"] == "province":
            current = holder["id"]
        else:
            slot = target[2] if isinstance(target, tuple) and target[0] == "order" else None
            if slot is None:
                current = holder["seat_id"]
            else:
                current = holder["city_ids"][slot]
        if current == entry["id"]:
            continue
        if entry["id"] in used:
            raise SystemExit(f"别名 ID 已被其他实体占用：{entry['id']}")
        if entry["level"] == "state":
            holder["id"] = entry["id"]
        elif entry["level"] == "province":
            holder["id"] = entry["id"]
        elif slot is None:
            holder["seat_id"] = entry["id"]
        else:
            holder["city_ids"][slot] = entry["id"]
        used.add(entry["id"])
        print(f"旧 ID 保留：{entry['id']} → {' / '.join(entry['path'])}")


def validate(states):
    total_provinces = sum(len(state["provinces"]) for state in states)
    total_cities = 0
    counties = 0
    for state in states:
        if state["seat"]:
            total_cities += 1
            if state["seat"].endswith("县"):
                counties += 1
        for province in state["provinces"]:
            if province["center"]:
                total_cities += 1
                if province["center"].endswith("县"):
                    counties += 1
            total_cities += len(province["cities"])
            counties += sum(1 for city in province["cities"] if city.endswith("县"))

    actual = {
        "states": len(states),
        "provinces": total_provinces,
        "cities": total_cities,
        "counties": counties,
        "state_seats": sum(1 for state in states if state["seat"]),
    }
    for key, expected in EXPECTED.items():
        if actual[key] != expected:
            raise SystemExit(
                f"{key} 数量与源文件口径不符：生成 {actual[key]}，预期 {expected}。"
                "请核对源文件是否增删条目，再更新 EXPECTED。"
            )

    numbers = [state["number"] for state in states]
    if numbers != list(range(1, len(states) + 1)):
        raise SystemExit("州编号不连续，源文件章节可能被改动")

    capital = [state for state in states if state["name"] == CAPITAL]
    if len(capital) != 1:
        raise SystemExit(f"首都条目异常：{len(capital)} 条")
    if capital[0]["provinces"] or capital[0]["seat"]:
        raise SystemExit("首都条目出现了下辖省或州治，需重新核对源文件")

    for state in states:
        if state["name"] == CAPITAL:
            continue
        if not state["seat"]:
            raise SystemExit(f"州缺州治：{state['name']}")
        if not state["provinces"]:
            raise SystemExit(f"州缺下辖省：{state['name']}")
        if not state["note"]:
            raise SystemExit(f"州缺简况：{state['name']}")
    for state in states:
        for province in state["provinces"]:
            if not province["name"].endswith("省"):
                raise SystemExit(f"省名不以「省」结尾：{state['name']} / {province['name']}")
            if not province["note"]:
                raise SystemExit(f"省缺简况：{province['name']}")
            if not province["center"]:
                raise SystemExit(f"省缺行政中心：{province['name']}")
            if not province["cities"]:
                raise SystemExit(f"省缺所属市名单：{province['name']}")
            for name in [province["center"], *province["cities"]]:
                if not name.endswith(CITY_SUFFIX):
                    raise SystemExit(f"市名后缀异常：{province['name']} / {name}")

    province_names = [province["name"] for state in states for province in state["provinces"]]
    duplicated = [name for name, count in Counter(province_names).items() if count > 1]
    if duplicated:
        raise SystemExit(f"省名重复：{duplicated[:5]}")

    city_names = Counter()
    for state in states:
        if state["seat"]:
            city_names[state["seat"]] += 1
        for province in state["provinces"]:
            if province["center"]:
                city_names[province["center"]] += 1
            for city in province["cities"]:
                city_names[city] += 1
    duplicate_cities = {name for name, count in city_names.items() if count > 1}
    if duplicate_cities != EXPECTED_DUPLICATE_CITIES:
        added = sorted(duplicate_cities - EXPECTED_DUPLICATE_CITIES)
        gone = sorted(EXPECTED_DUPLICATE_CITIES - duplicate_cities)
        raise SystemExit(
            "同名市清单与预期不符："
            f"新增 {added or '无'}，消失 {gone or '无'}。"
            "请核对源文件，再同步 EXPECTED_DUPLICATE_CITIES 与实施方案。"
        )
    actual["duplicate_cities"] = sorted(duplicate_cities)

    ids = []
    for state in states:
        ids.append(state["id"])
        if state["seat"]:
            ids.append(state["seat_id"])
        for province in state["provinces"]:
            ids.append(province["id"])
            ids.extend(province["city_ids"])
    if len(ids) != len(set(ids)):
        duplicated = [value for value, count in Counter(ids).items() if count > 1]
        raise SystemExit(f"区划 ID 重复：{duplicated[:5]}")
    return actual


def check_organs(organs, states):
    """按体例拼出每个区划的三个机关全称，检查同名与覆盖项。

    同名区划（当前只有天河市）会拼出同名的机关，这是源文件本身的重名，
    不是体例错误：页面上两条都带归属，检索结果也带路径。除此之外不允许重名。
    """
    divisions = []
    for state in states:
        divisions.append((state["id"], state["name"]))
        if state["seat"]:
            divisions.append((state["seat_id"], state["seat"]))
        for province in state["provinces"]:
            divisions.append((province["id"], province["name"]))
            for city_id, name in zip(
                province["city_ids"],
                ([province["center"]] if province["center"] else []) + province["cities"],
            ):
                divisions.append((city_id, name))

    known = {value for value, _ in divisions}
    for key in organs.get("entityNames") or {}:
        if key not in known:
            raise SystemExit(f"机关体例的称名覆盖指向不存在的区划 ID：{key}")

    entity = organs.get("entityNames") or {}
    owners = {}
    for division_id, name in divisions:
        for item in organs["branches"]:
            full = item["prefix"] + entity.get(division_id, name) + item["suffix"]
            owners.setdefault(full, []).append((division_id, name))

    duplicated = {full: hits for full, hits in owners.items() if len(hits) > 1}
    name_counter = Counter(name for _, name in divisions)
    allowed = {name for name, count in name_counter.items() if count > 1}
    for full, hits in duplicated.items():
        if not all(name in allowed for _, name in hits):
            raise SystemExit(f"机关全称重名，但对应区划并不同名：{full} ← {hits}")

    expected = len(divisions) * len(organs["branches"])
    if len(owners) + sum(len(hits) - 1 for hits in duplicated.values()) != expected:
        raise SystemExit("机关全称计数与区划数不符")
    return {
        "organs": expected,
        "divisions": len(divisions),
        "ambiguous": sorted({full for full in duplicated}),
    }


def load_units():
    """地方机关下设机构的名单。名称按体例拼出，不逐条落盘。"""
    if not UNITS_DOC.exists():
        raise SystemExit(f"找不到地方机构名单：{UNITS_DOC}")
    config = json.loads(UNITS_DOC.read_text(encoding="utf-8"))
    groups = config.get("groups") or []
    if not groups:
        raise SystemExit("地方机构名单为空")
    seen_key = set()
    for group in groups:
        for key in ("key", "branch", "prefix"):
            if not group.get(key):
                raise SystemExit(f"机构名单分组缺少 {key}：{group.get('key')}")
        if group["key"] in seen_key:
            raise SystemExit(f"机构名单分组重复：{group['key']}")
        seen_key.add(group["key"])
        if group["branch"] not in {"party", "government", "parliament"}:
            raise SystemExit(f"机构名单体系非法：{group['branch']}")
        organs = group.get("organs") or {}
        shared = group.get("shared")
        if shared is not None:
            if organs:
                raise SystemExit(f"机构名单同时写了 organs 与 shared：{group['key']}")
            levels = group.get("levels") or []
            if not isinstance(levels, list) or not levels:
                raise SystemExit(f"共用名单缺少 levels：{group['key']}")
            organs = {level: json.loads(json.dumps(shared, ensure_ascii=False)) for level in levels}
            group["organs"] = organs
        if not organs:
            raise SystemExit(f"机构名单分组没有层级：{group['key']}")
        for level, units in organs.items():
            if level not in {"state", "province", "city", "county"}:
                raise SystemExit(f"机构名单层级非法：{level}")
            if not isinstance(units, list) or not units:
                raise SystemExit(f"机构名单为空：{group['key']} / {level}")
            # tierNames 是本级改名：州总行/省分行/市中心支行/县支行、高等/中级/基层法院
            applied = []
            for unit in units:
                copy = json.loads(json.dumps(unit, ensure_ascii=False))
                aliases = copy.pop("tierNames", None) or {}
                if aliases:
                    if not isinstance(aliases, dict):
                        raise SystemExit(f"机构层级别名格式非法：{unit['name']}")
                    if level != "state" and level not in aliases:
                        raise SystemExit(f"机构缺少 {level} 层别名：{unit['name']}")
                    if level in aliases and not aliases[level]:
                        raise SystemExit(f"机构层级别名为空：{unit['name']} / {level}")
                    if level in aliases:
                        copy["name"] = aliases[level]
                applied.append(copy)
            organs[level] = applied
            names = set()
            for unit in applied:
                for key in ("name", "duty", "kind"):
                    if not unit.get(key):
                        raise SystemExit(f"机构缺少 {key}：{unit.get('name')}")
                if unit["name"] in names:
                    raise SystemExit(f"机构重名：{group['key']} / {level} / {unit['name']}")
                names.add(unit["name"])
            for unit in applied:
                parent = unit.get("parent") or ""
                if parent:
                    if parent not in names:
                        raise SystemExit(f"机构的上级不在同一层级名单里：{unit['name']} → {parent}")
                    if parent == unit["name"]:
                        raise SystemExit(f"机构不能以自己为上级：{unit['name']}")
    return config


def check_units(units, states):
    """按名单给三级区划拼全称，检查重名与计数。

    天京为州级、州治市为省级，所以「市」不能一概按最低一级取名单：
    这里按区划的实际等级归到 state / province / city / county 四套名单。
    同名市按完整归属路径区分，不当作重复。
    """
    groups = units.get("groups") or []
    divisions = {"state": [], "province": [], "city": [], "county": []}

    def tier_of(name):
        return "county" if name.endswith("县") else "city"

    for state in states:
        divisions["state"].append((state["name"],))
        if state.get("seat"):
            divisions[tier_of(state["seat"])].append((state["name"], state["seat"]))
        for province in state.get("provinces") or []:
            divisions["province"].append((state["name"], province["name"]))
            if province.get("center"):
                divisions[tier_of(province["center"])].append(
                    (state["name"], province["name"], province["center"])
                )
            for city in province.get("cities") or []:
                divisions[tier_of(city)].append((state["name"], province["name"], city))
    total = 0
    by_level = {}
    owners = {}
    for group in groups:
        for level, paths in divisions.items():
            spec = group["organs"].get(level) or []
            if not spec:
                continue
            by_level[level] = by_level.get(level, 0) + len(spec) * len(paths)
            for path in paths:
                for unit in spec:
                    full = group["prefix"] + path[-1] + unit["name"]
                    owners.setdefault(full, []).append(" / ".join(path))
                    total += 1
    duplicated = {full: paths for full, paths in owners.items() if len(paths) != len(set(paths))}
    if duplicated:
        raise SystemExit(f"同一区划内下设机构全称重复：{sorted(duplicated)[:3]}")
    return {
        "units": total,
        "by_level": by_level,
        "per_state": sum(len(g["organs"].get("state") or []) for g in groups),
    }


def emit(states, actual, organs, units, source: Path):
    payload = {
        "source": {
            "name": SOURCE_NAME,
            "file": source.name,
            "digest": hashlib.sha256(source.read_bytes()).hexdigest()[:12],
            "counts": actual,
            # 机关全称由体例拼出，不逐条落盘：改体例只改 data/local-government-organs.json
            "organs": {
                "prefix": organs["prefix"],
                "branches": organs["branches"],
                "central": organs["central"],
                "entityNames": organs.get("entityNames") or {},
            },
            # 下设机构：名称同样按体例拼出，这里只给名单与职掌
            "units": {
                "groups": [
                    {
                        "key": group["key"],
                        "branch": group["branch"],
                        "prefix": group["prefix"],
                        "organs": group["organs"],
                    }
                    for group in units.get("groups") or []
                ],
            },
        },
        # 结构：州 → 省 → 市；市用 [id, 名称]，层级由所在位置与名称后缀确定
        "states": [
            {
                "id": state["id"],
                "name": state["name"],
                "rank": "京" if state["name"] == CAPITAL else "州",
                "note": state["note"],
                **(
                    {"seat": [state["seat_id"], state["seat"], state["seat_note"]]}
                    if state["seat"]
                    else {}
                ),
                "provinces": [
                    {
                        "id": province["id"],
                        "name": province["name"],
                        "note": province["note"],
                        "seat": [province["city_ids"][0], province["center"]]
                        if province["center"]
                        else None,
                        "cities": [
                            [city_id, name]
                            for city_id, name in zip(
                                province["city_ids"][1 if province["center"] else 0 :],
                                province["cities"],
                            )
                        ],
                    }
                    for province in state["provinces"]
                ],
            }
            for state in states
        ],
    }
    OUTPUT_JS.write_text(
        "/* 由 tools/build_local_government.py 生成；来源：设计稿/源文件/"
        "天华帝国行政区划名录（含辖市）.docx；不要手工编辑。 */\n"
        "window.PORTAL_LOCAL=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
        newline="\n",
    )
    return payload


def main():
    states = parse(SOURCE_DOC)
    aliases = load_aliases()
    organs = load_organs()
    units = load_units()
    assign_ids(states, aliases)
    actual = validate(states)
    organ_stats = check_organs(organs, states)
    unit_stats = check_units(units, states)
    emit(states, actual, organs, units, SOURCE_DOC)
    size = OUTPUT_JS.stat().st_size
    print(f"已写入 {OUTPUT_JS.relative_to(ROOT)}（{size / 1024:.0f} KB）")
    print(
        f"州级 {actual['states']} · 省 {actual['provinces']} · 市与县 {actual['cities']}"
        f"（其中县 {actual['counties']}）· 州治 {actual['state_seats']}"
    )
    print(
        f"机关 {organ_stats['organs']} 条（{organ_stats['divisions']} 个区划 × 3 套）"
        + (f"；同名机关 {len(organ_stats['ambiguous'])} 组" if organ_stats["ambiguous"] else "")
    )
    print(
        f"下设机构 {unit_stats['units']} 条（"
        + "、".join(
            f"{label} {unit_stats['by_level'].get(level, 0)}"
            for level, label in (
                ("state", "州级"), ("province", "省级"), ("city", "市级"), ("county", "县级")
            )
        )
        + f"；每州级区划 {unit_stats['per_state']} 个）"
    )


if __name__ == "__main__":
    main()
