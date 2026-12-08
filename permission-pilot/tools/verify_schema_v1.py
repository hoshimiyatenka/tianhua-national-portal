#!/usr/bin/env python3
"""在隔离的临时 MySQL 8.0 实例上实测 V1__schema.sql 并落盘验收证据。

设计要点：
- **完全隔离**：脚本用 `mysqld --initialize-insecure` 在系统临时目录拉起一个独立的
  MySQL 8.0 实例（随机端口、关闭 mysqlx 与 binlog、不碰系统既有实例），验证结束后
  一律关闭并清理。不读写开发库，也不读取任何既有账号口令。
- **真实负例**：所有“应被拒绝”的用例都真的执行 SQL，并断言 MySQL 报出预期错误码
  （1452 外键、3819 CHECK、1062 唯一键、1644 触发器 SIGNAL）。
- **证据落盘**：结果写入 permission-pilot/data/acceptance/schema-v1-verification.json。

用法：
    python permission-pilot/tools/verify_schema_v1.py
    python permission-pilot/tools/verify_schema_v1.py --mysqld "C:/path/to/mysqld.exe"

退出码：0 全部通过；1 存在失败项或环境不可用。
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import random
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = ROOT / "permission-pilot/src/main/resources/db/migration/V1__schema.sql"
EVIDENCE = ROOT / "permission-pilot/data/acceptance/schema-v1-verification.json"

COLLATION = "utf8mb4_0900_ai_ci"
DATABASE = "permission_schema_v1"

# 期望表清单：22 张。历史冗余表 pilot_session / pilot_auth_request 必须缺席。
EXPECTED_TABLES = [
    "account",
    "access_context",
    "access_grant",
    "audit_chain_tail",
    "audit_event",
    "control_action_outbox",
    "control_event_sequence",
    "control_replay_receipt",
    "grant_scope",
    "grant_version",
    "outbox_event",
    "person",
    "policy_version",
    "queued_task",
    "release_projection",
    "request_dedup",
    "resource",
    "retention_hold",
    "SPRING_SESSION",
    "SPRING_SESSION_ATTRIBUTES",
    "workflow_assignment",
    "workflow_decision",
]

FORBIDDEN_TABLES = ["pilot_session", "pilot_auth_request"]

# 必须真实出现于 information_schema.statistics 的复合索引。
EXPECTED_INDEXES: list[dict[str, Any]] = [
    {"table": "access_context", "index": "idx_context_account_status_valid",
     "columns": ["account_id", "status", "valid_to"]},
    {"table": "access_grant", "index": "idx_grant_account_ctx_status",
     "columns": ["account_id", "context_id", "status"]},
    {"table": "grant_version", "index": "idx_grant_version_grant_status_valid",
     "columns": ["grant_id", "status", "valid_to"]},
    {"table": "grant_scope", "index": "idx_grant_scope_resource_op",
     "columns": ["resource_id", "operation_code"]},
    {"table": "audit_event", "index": "idx_audit_correlation",
     "columns": ["correlation_id"]},
    {"table": "audit_event", "index": "idx_audit_resource",
     "columns": ["resource_id", "event_time"]},
    {"table": "audit_event", "index": "idx_audit_actor_time",
     "columns": ["actor_account_id", "event_time"]},
    {"table": "audit_event", "index": "idx_audit_event_time",
     "columns": ["event_time"]},
    {"table": "audit_event", "index": "uq_audit_event_hash",
     "columns": ["event_hash"], "unique": True},
    {"table": "outbox_event", "index": "idx_outbox_status_created",
     "columns": ["status", "created_at"]},
    {"table": "queued_task", "index": "idx_queued_task_grant_status",
     "columns": ["grant_version_id", "status"]},
    {"table": "queued_task", "index": "idx_queued_task_status_not_before",
     "columns": ["status", "not_before"]},
    {"table": "retention_hold", "index": "idx_retention_hold_resource_status",
     "columns": ["resource_id", "status"]},
]

EXPECTED_TRIGGERS = [
    {"table": "account", "trigger": "trg_account_auth_epoch", "timing": "BEFORE UPDATE"},
    {"table": "audit_event", "trigger": "trg_audit_event_no_update", "timing": "BEFORE UPDATE"},
    {"table": "audit_event", "trigger": "trg_audit_event_no_delete", "timing": "BEFORE DELETE"},
    {"table": "audit_chain_tail", "trigger": "trg_audit_chain_tail_no_delete", "timing": "BEFORE DELETE"},
    {"table": "retention_hold", "trigger": "trg_retention_hold_no_delete", "timing": "BEFORE DELETE"},
]

# MySQL 错误码：外键 1452、CHECK 3819、唯一键 1062、触发器 SIGNAL 1644。
ER_FK_VIOLATION = 1452
ER_CHECK_VIOLATION = 3819
ER_DUP_ENTRY = 1062
ER_SIGNAL = 1644


class Results:
    """按验收条目收集 pass/fail，最后统一落盘。"""

    def __init__(self) -> None:
        self.checks: list[dict[str, Any]] = []

    def record(self, check_id: str, description: str, passed: bool, **evidence: Any) -> bool:
        self.checks.append(
            {"id": check_id, "description": description, "passed": bool(passed), **evidence}
        )
        print(f"[{'PASS' if passed else 'FAIL'}] {check_id}: {description}")
        return passed


class MySQLError(RuntimeError):
    def __init__(self, code: int, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class Client:
    """以 mysql.exe 批处理模式执行 SQL，避免引入第三方驱动依赖。"""

    def __init__(self, binary: Path, port: int, database: str | None) -> None:
        self.binary = binary
        self.port = port
        self.database = database

    def _command(self, extra: list[str]) -> list[str]:
        command = [
            str(self.binary),
            "--no-defaults",
            "--protocol=TCP",
            "-h", "127.0.0.1",
            "-P", str(self.port),
            "-u", "root",
            "--default-character-set=utf8mb4",
        ]
        if self.database:
            command.append(self.database)
        command.extend(extra)
        return command

    def run_sql(self, sql: str) -> str:
        """执行单条/多条 SQL；失败抛 MySQLError（带 MySQL 错误码）。"""
        result = subprocess.run(
            self._command(["--raw", "--batch", "--skip-column-names", "-e", sql]),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if result.returncode != 0:
            match = re.search(r"ERROR (\d+)", result.stderr)
            raise MySQLError(
                int(match.group(1)) if match else 0,
                result.stderr.strip() or result.stdout.strip(),
            )
        return result.stdout.strip()

    def run_script(self, path: Path) -> str:
        """以 stdin 载入整份 SQL 脚本，等价于 Flyway / mysql < file 的真实路径。"""
        with path.open("rb") as handle:
            result = subprocess.run(
                self._command(["--batch"]),
                stdin=handle,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
            )
        if result.returncode != 0:
            raise MySQLError(0, (result.stderr or result.stdout).strip())
        return result.stdout.strip()

    def query(self, sql: str) -> list[list[str]]:
        result = subprocess.run(
            self._command(["--batch", "--skip-column-names", "-e", sql]),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if result.returncode != 0:
            raise MySQLError(0, result.stderr.strip())
        return [line.split("\t") for line in result.stdout.splitlines() if line.strip()]

    def scalar(self, sql: str) -> str:
        rows = self.query(sql)
        return rows[0][0] if rows and rows[0] else ""


class IsolatedServer:
    """临时 MySQL 8.0 实例：独立 datadir、随机端口，退出必销毁。"""

    def __init__(self, mysqld: Path, mysqladmin: Path, mysql: Path, timeout: int = 120) -> None:
        self.mysqld = mysqld
        self.mysqladmin = mysqladmin
        self.mysql = mysql
        self.timeout = timeout
        self.workdir = Path(tempfile.mkdtemp(prefix="mysql-verify-v1-"))
        self.datadir = self.workdir / "data"
        self.datadir.mkdir()
        self.log = self.workdir / "mysqld.err"
        self.port = 0
        self.process: subprocess.Popen[bytes] | None = None
        self.flags = 0
        if os.name == "nt":
            self.flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)

    def _basedir(self) -> Path | None:
        """Windows 安装目录需要显式 basedir，否则找不到 errmsg.sys。"""
        if os.name != "nt":
            return None
        candidate = self.mysqld.parent.parent
        if (candidate / "share" / "english" / "errmsg.sys").is_file():
            return candidate
        return None

    def start(self) -> None:
        basedir = self._basedir()
        init = [str(self.mysqld), "--no-defaults", "--initialize-insecure", f"--datadir={self.datadir}"]
        if basedir:
            init.append(f"--basedir={basedir}")
        result = subprocess.run(init, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if result.returncode != 0:
            raise RuntimeError(
                "mysqld --initialize-insecure 失败：\n"
                + (result.stderr or result.stdout).strip()[-1200:]
            )

        self.port = pick_port()
        launch = [
            str(self.mysqld),
            "--no-defaults",
            f"--datadir={self.datadir}",
            f"--port={self.port}",
            "--bind-address=127.0.0.1",
            "--mysqlx=OFF",
            "--skip-log-bin",
            "--performance-schema=OFF",
            f"--log-error={self.log}",
            "--pid-file=" + str(self.workdir / "mysqld.pid"),
        ]
        if basedir:
            launch.append(f"--basedir={basedir}")
        self.process = subprocess.Popen(
            launch,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=self.flags,
        )
        deadline = time.time() + self.timeout
        while time.time() < deadline:
            if self.process.poll() is not None:
                raise RuntimeError(
                    "临时 mysqld 启动即退出：\n"
                    + (self.log.read_text(encoding="utf-8", errors="replace")[-1200:] if self.log.is_file() else "")
                )
            ping = subprocess.run(
                [str(self.mysqladmin), "--no-defaults", "--protocol=TCP",
                 "-h", "127.0.0.1", "-P", str(self.port), "-u", "root", "--connect-timeout=2", "ping"],
                capture_output=True,
                text=True,
            )
            if ping.returncode == 0:
                return
            time.sleep(0.4)
        raise RuntimeError("等不到临时 mysqld 就绪，超时")

    def stop(self) -> None:
        if self.process and self.process.poll() is None:
            subprocess.run(
                [str(self.mysqladmin), "--no-defaults", "--protocol=TCP",
                 "-h", "127.0.0.1", "-P", str(self.port), "-u", "root", "shutdown"],
                capture_output=True,
                text=True,
            )
            try:
                self.process.wait(timeout=45)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=15)
        for attempt in range(5):
            try:
                shutil.rmtree(self.workdir, ignore_errors=False)
                return
            except OSError:
                time.sleep(0.8 * (attempt + 1))
        shutil.rmtree(self.workdir, ignore_errors=True)


def find_binary(names: tuple[str, ...], windows_candidates: list[Path], posix_candidates: list[Path]) -> Path | None:
    for name in names:
        which = shutil.which(name)
        if which:
            return Path(which)
    for candidate in windows_candidates if os.name == "nt" else posix_candidates:
        if candidate.is_file():
            return candidate
    return None


def find_mysqld() -> Path | None:
    """定位 mysqld：优先 PATH，其次各平台常见安装位置。"""
    return find_binary(
        ("mysqld.exe",) if os.name == "nt" else ("mysqld",),
        [
            Path(r"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe"),
            Path(r"C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe"),
        ],
        [
            Path("/usr/sbin/mysqld"),
            Path("/usr/local/mysql/bin/mysqld"),
            Path("/usr/libexec/mysqld"),
        ],
    )



def mysql_version(mysqld: Path) -> str:
    result = subprocess.run([str(mysqld), "--version"], capture_output=True, text=True, encoding="utf-8", errors="replace")
    raw = (result.stdout or result.stderr).strip()
    # 剥离本机可执行文件绝对路径，只保留 "Ver 8.0.x ..." 以便证据文件跨机器可复现。
    match = re.search(r"(Ver\s+\d+\.\d+\.\d+.*)", raw)
    return f"mysqld {match.group(1)}" if match else raw


def pick_port() -> int:
    for _ in range(25):
        port = random.randint(20000, 60000)
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            probe.settimeout(0.3)
            if probe.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return 27777


# ---------------------------------------------------------------------------
# 验收条目
# ---------------------------------------------------------------------------

def seed_fixtures(client: Client) -> None:
    """写入负例与触发器验证所需的最小夹具数据。"""
    client.run_sql(
        """
        INSERT INTO person (person_id, full_name) VALUES
          ('P-001', '张 三'), ('P-002', '李 四');
        INSERT INTO account (account_id, person_id, login_name, status, auth_epoch) VALUES
          ('A-001', 'P-001', 'zhangsan', 'ACTIVE', 0),
          ('A-002', 'P-002', 'lisi',     'SUSPENDED', 0);
        INSERT INTO resource (resource_id, resource_type, display_name) VALUES
          ('R-001', 'DOCUMENT', '归档文档 R-001');
        INSERT INTO access_context (context_id, account_id, person_id, context_code, valid_from, valid_to) VALUES
          ('C-001', 'A-001', 'P-001', 'CTX-PORTAL', '2026-01-01 00:00:00', '2027-01-01 00:00:00');
        INSERT INTO access_grant (grant_id, account_id, person_id, context_id, grant_code, valid_from, valid_to) VALUES
          ('G-001', 'A-001', 'P-001', 'C-001', 'GRANT-READ', '2026-01-01 00:00:00', '2027-01-01 00:00:00');
        INSERT INTO grant_version (grant_version_id, grant_id, version_no, valid_from, valid_to) VALUES
          ('GV-001', 'G-001', 1, '2026-01-01 00:00:00', '2027-01-01 00:00:00');
        INSERT INTO audit_event (event_time, actor_account_id, action_code, resource_id, correlation_id, event_hash, prev_hash) VALUES
          ('2026-01-02 00:00:00', 'A-001', 'CONTEXT_CREATED', 'R-001', 'CORR-1',
           '1111111111111111111111111111111111111111111111111111111111111111', NULL);
        INSERT INTO audit_chain_tail (singleton_id, last_event_hash, last_event_seq) VALUES
          (1, '1111111111111111111111111111111111111111111111111111111111111111', 1);
        INSERT INTO workflow_assignment (assignment_id, account_id, person_id, workflow_key, valid_from, valid_to) VALUES
          ('WA-001', 'A-001', 'P-001', 'WF-GRANT-001', '2026-01-01 00:00:00', '2027-01-01 00:00:00');
        INSERT INTO retention_hold (hold_id, resource_id, status, reason, created_by_account_id) VALUES
          ('H-001', 'R-001', 'ACTIVE', '合规核查留存冻结', 'A-001');
        INSERT INTO control_action_outbox (action_type, status) VALUES
          ('GRANT_ISSUE', 'PENDING');
        """
    )
    # auth_epoch 触发器基线确认：P-002 对应账号先置为 ACTIVE 再验证跃迁
    client.run_sql("UPDATE account SET status = 'ACTIVE' WHERE account_id = 'A-002';")


def check_schema_load(client: Client, results: Results) -> None:
    """条目 1：V1 一次性建库成功，核对表数量与清单。"""
    actual = sorted(
        row[0]
        for row in client.query(
            f"SELECT table_name FROM information_schema.tables "
            f"WHERE table_schema = '{DATABASE}' AND table_type = 'BASE TABLE'"
        )
    )
    # lower_case_table_names=1 的实例上表单名会变小写，比对时统一大小写。
    actual_folded = {name.casefold() for name in actual}
    expected_folded = {name.casefold() for name in EXPECTED_TABLES}
    forbidden_present = sorted(
        name for name in FORBIDDEN_TABLES if name.casefold() in actual_folded
    )
    results.record(
        "schema_load",
        "V1__schema.sql 一次性建库成功，表数量与清单一致，且不含历史冗余会话表",
        actual_folded == expected_folded and not forbidden_present,
        expected_table_count=len(EXPECTED_TABLES),
        actual_table_count=len(actual),
        missing=sorted(expected_folded - actual_folded),
        unexpected=sorted(actual_folded - expected_folded),
        forbidden_absent=not forbidden_present,
        forbidden_present=forbidden_present,
    )


def check_collations(client: Client, results: Results) -> None:
    """条目 2：全库所有表（含 SPRING_SESSION*）统一 utf8mb4_0900_ai_ci。"""
    rows = client.query(
        f"SELECT table_name, table_collation, engine, row_format "
        f"FROM information_schema.tables "
        f"WHERE table_schema = '{DATABASE}' AND table_type = 'BASE TABLE'"
    )
    offenders = [
        {"table": row[0], "collation": row[1], "engine": row[2]}
        for row in rows
        if row[1] != COLLATION
    ]
    non_innodb = [row[0] for row in rows if row[2] != "InnoDB"]
    spring_dynamic = [
        row[0] for row in rows
        if row[0].casefold() in {"spring_session", "spring_session_attributes"} and row[3] != "Dynamic"
    ]
    results.record(
        "uniform_collation",
        "全库所有表（含 SPRING_SESSION*）均为 InnoDB + utf8mb4_0900_ai_ci，Spring Session 保持 ROW_FORMAT=DYNAMIC",
        not offenders and not non_innodb and not spring_dynamic,
        tables_checked=len(rows),
        expected_collation=COLLATION,
        offenders=offenders,
        non_innodb=non_innodb,
        spring_session_not_dynamic=spring_dynamic,
    )


def expect_rejected(
    client: Client,
    results: Results,
    check_id: str,
    description: str,
    sql: str,
    expected_code: int,
) -> dict[str, Any]:
    """执行一条本应被拒绝的 SQL，断言 MySQL 返回预期错误码。"""
    try:
        client.run_sql(sql)
    except MySQLError as error:
        passed = error.code == expected_code
        results.record(
            check_id, description, passed,
            expected_error_code=expected_code,
            actual_error_code=error.code,
            error_message=error.message.splitlines()[0][:300] if error.message else "",
        )
        return {"passed": passed, "error_code": error.code}
    results.record(
        check_id, description, False,
        expected_error_code=expected_code,
        actual_error_code=0,
        error_message="SQL 竟然执行成功，约束未生效",
    )
    return {"passed": False, "error_code": 0}


def check_negative_cases(client: Client, results: Results) -> None:
    """条目 3：负例拦截实测。"""
    # 3.1 组合外键：四张下游表 account_id 与 person_id 不匹配 + 跨账号上下文绑定必被拒绝
    expect_rejected(
        client, results,
        "fk_account_person_mismatch",
        "access_context 写入 account_id='A-001' 但 person_id='P-002'（跨账号错配）被组合外键拒绝",
        """
        INSERT INTO access_context
          (context_id, account_id, person_id, context_code, valid_from, valid_to)
        VALUES ('C-BAD', 'A-001', 'P-002', 'CTX-BAD', '2026-01-01 00:00:00', '2027-01-01 00:00:00')
        """,
        ER_FK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "fk_grant_account_person_mismatch",
        "access_grant 写入 account_id='A-001' 但 person_id='P-002' 被组合外键拒绝",
        """
        INSERT INTO access_grant
          (grant_id, account_id, person_id, context_id, grant_code, valid_from, valid_to)
        VALUES ('G-BAD-1', 'A-001', 'P-002', 'C-001', 'GRANT-BAD-1', '2026-01-01 00:00:00', '2027-01-01 00:00:00')
        """,
        ER_FK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "fk_grant_cross_account_context",
        "access_grant 使用账号 A-002 绑定账号 A-001 的 access_context('C-001') 被三列组合外键拒绝",
        """
        INSERT INTO access_grant
          (grant_id, account_id, person_id, context_id, grant_code, valid_from, valid_to)
        VALUES ('G-BAD-2', 'A-002', 'P-002', 'C-001', 'GRANT-BAD-2', '2026-01-01 00:00:00', '2027-01-01 00:00:00')
        """,
        ER_FK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "fk_workflow_assignment_account_person_mismatch",
        "workflow_assignment 写入 account_id='A-001' 但 person_id='P-002' 被组合外键拒绝",
        """
        INSERT INTO workflow_assignment
          (assignment_id, account_id, person_id, workflow_key, valid_from, valid_to)
        VALUES ('WA-BAD', 'A-001', 'P-002', 'WF-BAD', '2026-01-01 00:00:00', '2027-01-01 00:00:00')
        """,
        ER_FK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "fk_workflow_decision_account_person_mismatch",
        "workflow_decision 写入 account_id='A-001' 但 person_id='P-002' 被组合外键拒绝",
        """
        INSERT INTO workflow_decision
          (decision_id, assignment_id, account_id, person_id, decision_code, decided_at)
        VALUES ('WD-BAD', 'WA-001', 'A-001', 'P-002', 'APPROVE', '2026-01-02 00:00:00')
        """,
        ER_FK_VIOLATION,
    )

    # 3.2 retention_hold：解除三元组自洽性 + 禁止物理删除
    expect_rejected(
        client, results,
        "check_retention_hold_released_without_timestamp",
        "retention_hold 写入 status='RELEASED' 且 released_at IS NULL 被 CHECK 拒绝",
        """
        INSERT INTO retention_hold
          (hold_id, resource_id, status, reason, released_by_account_id, release_reason)
        VALUES ('H-BAD', 'R-001', 'RELEASED', '负例：解除但无解除时间', 'A-001', '原因')
        """,
        ER_CHECK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "check_retention_hold_released_without_reason",
        "retention_hold 写入 status='RELEASED' 但 release_reason 为空被 CHECK 拒绝",
        """
        INSERT INTO retention_hold
          (hold_id, resource_id, status, reason, released_at, released_by_account_id, release_reason)
        VALUES ('H-BAD-2', 'R-001', 'RELEASED', '负例：解除无原因', '2026-01-03 00:00:00', 'A-001', '   ')
        """,
        ER_CHECK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "check_retention_hold_active_with_release_fields",
        "retention_hold 写入 status='ACTIVE' 但带 released_at 被 CHECK 拒绝",
        """
        INSERT INTO retention_hold
          (hold_id, resource_id, status, reason, released_at)
        VALUES ('H-BAD-3', 'R-001', 'ACTIVE', '负例：未解除却带时间', '2026-01-03 00:00:00')
        """,
        ER_CHECK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "trigger_retention_hold_no_delete",
        "retention_hold 执行物理 DELETE 被 BEFORE DELETE 触发器拒绝",
        "DELETE FROM retention_hold WHERE hold_id = 'H-001'",
        ER_SIGNAL,
    )

    # 3.3 状态与撤回字段联动（policy_version / release_projection）
    expect_rejected(
        client, results,
        "check_release_projection_withdrawn_without_timestamp",
        "release_projection 写入 release_status='WITHDRAWN' 但 withdrawn_at IS NULL 被 CHECK 拒绝",
        """
        INSERT INTO release_projection (projection_id, resource_id, projection_version, release_status)
        VALUES ('PRJ-BAD', 'R-001', 1, 'WITHDRAWN')
        """,
        ER_CHECK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "check_policy_version_withdrawn_without_timestamp",
        "policy_version 写入 status='WITHDRAWN' 但 withdrawn_at IS NULL 被 CHECK 拒绝",
        """
        INSERT INTO policy_version (policy_id, version_no, title, status)
        VALUES ('POL-BAD', 1, '负例制度', 'WITHDRAWN')
        """,
        ER_CHECK_VIOLATION,
    )

    # 3.4 单行表与控制平面枚举约束
    expect_rejected(
        client, results,
        "check_control_event_sequence_singleton",
        "control_event_sequence 写入 singleton_id = 2 被 CHECK 拒绝",
        "INSERT INTO control_event_sequence (singleton_id, last_event_seq) VALUES (2, 0)",
        ER_CHECK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "check_audit_chain_tail_singleton",
        "audit_chain_tail 写入 singleton_id = 2 被 CHECK 拒绝",
        """
        INSERT INTO audit_chain_tail (singleton_id, last_event_hash, last_event_seq)
        VALUES (2, '2222222222222222222222222222222222222222222222222222222222222222', 2)
        """,
        ER_CHECK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "check_control_action_type_enum",
        "control_action_outbox 写入非法 action_type 被 CHECK 拒绝",
        "INSERT INTO control_action_outbox (action_type) VALUES ('UNKNOWN_ACTION')",
        ER_CHECK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "check_control_replay_outcome_enum",
        "control_replay_receipt 写入非法 outcome 被 CHECK 拒绝",
        "INSERT INTO control_replay_receipt (action_id, outcome) VALUES (1, 'UNKNOWN_OUTCOME')",
        ER_CHECK_VIOLATION,
    )
    expect_rejected(
        client, results,
        "check_audit_event_prev_hash_len",
        "audit_event 写入长度非 64 的 prev_hash 被 CHECK 拒绝",
        """
        INSERT INTO audit_event (event_time, action_code, event_hash, prev_hash)
        VALUES ('2026-01-03 00:00:00', 'CONTEXT_CLOSED',
                '2222222222222222222222222222222222222222222222222222222222222222', 'short-hash')
        """,
        ER_CHECK_VIOLATION,
    )

    # 3.5 audit_event：重复 event_hash 必被唯一键拒绝
    expect_rejected(
        client, results,
        "uq_audit_event_hash_duplicate",
        "audit_event 写入重复 event_hash 被唯一键拒绝",
        """
        INSERT INTO audit_event (event_time, action_code, event_hash)
        VALUES ('2026-01-03 00:00:00', 'CONTEXT_CLOSED',
                '1111111111111111111111111111111111111111111111111111111111111111')
        """,
        ER_DUP_ENTRY,
    )


def check_audit_immutability(client: Client, results: Results) -> None:
    """条目 3（续）：audit_event 的 UPDATE / DELETE 必须被触发器拒绝。"""
    expect_rejected(
        client, results,
        "trigger_audit_event_no_update",
        "audit_event 执行 UPDATE 被 BEFORE UPDATE 触发器拒绝",
        "UPDATE audit_event SET action_code = 'GRANT_ISSUED' WHERE event_hash = "
        "'1111111111111111111111111111111111111111111111111111111111111111'",
        ER_SIGNAL,
    )
    expect_rejected(
        client, results,
        "trigger_audit_event_no_delete",
        "audit_event 执行 DELETE 被 BEFORE DELETE 触发器拒绝",
        "DELETE FROM audit_event WHERE event_hash = "
        "'1111111111111111111111111111111111111111111111111111111111111111'",
        ER_SIGNAL,
    )
    expect_rejected(
        client, results,
        "trigger_audit_chain_tail_no_delete",
        "audit_chain_tail 执行 DELETE 被 BEFORE DELETE 触发器拒绝",
        "DELETE FROM audit_chain_tail WHERE singleton_id = 1",
        ER_SIGNAL,
    )


def check_auth_epoch_trigger(client: Client, results: Results) -> None:
    """条目 3（续）：account 离开 ACTIVE 时 auth_epoch 由 0 递增为 1。"""
    before = client.query("SELECT auth_epoch, status FROM account WHERE account_id = 'A-002'")
    client.run_sql("UPDATE account SET status = 'SUSPENDED' WHERE account_id = 'A-002'")
    after = client.query("SELECT auth_epoch, status FROM account WHERE account_id = 'A-002'")
    before_epoch = before[0][0] if before else ""
    after_epoch = after[0][0] if after else ""
    results.record(
        "trigger_account_auth_epoch",
        "account 状态 ACTIVE→SUSPENDED 后，trg_account_auth_epoch 使 auth_epoch 从 0 递增为 1",
        before_epoch == "0" and after_epoch == "1",
        before={"auth_epoch": before_epoch, "status": before[0][1] if before else ""},
        after={"auth_epoch": after_epoch, "status": after[0][1] if after else ""},
    )


def check_indexes(client: Client, results: Results) -> None:
    """条目 4：全部复合索引真实存在于 information_schema.statistics。"""
    missing: list[dict[str, Any]] = []
    mismatched: list[dict[str, Any]] = []
    for expected in EXPECTED_INDEXES:
        rows = client.query(
            "SELECT seq_in_index, column_name, non_unique FROM information_schema.statistics "
            f"WHERE table_schema = '{DATABASE}' "
            f"  AND LOWER(table_name) = LOWER('{expected['table']}') "
            f"  AND LOWER(index_name) = LOWER('{expected['index']}') "
            "ORDER BY seq_in_index"
        )
        if not rows:
            missing.append({"table": expected["table"], "index": expected["index"]})
            continue
        columns = [row[1] for row in rows]
        unique = rows[0][2] == "0"
        if columns != expected["columns"] or unique != expected.get("unique", False):
            mismatched.append(
                {
                    "table": expected["table"],
                    "index": expected["index"],
                    "expected_columns": expected["columns"],
                    "actual_columns": columns,
                    "expected_unique": expected.get("unique", False),
                    "actual_unique": unique,
                }
            )
    results.record(
        "composite_indexes",
        "任务要求的全部热路径与运维复合索引均真实存在，列顺序与唯一性一致",
        not missing and not mismatched,
        checked=len(EXPECTED_INDEXES),
        missing=missing,
        mismatched=mismatched,
    )


def check_triggers(client: Client, results: Results) -> None:
    """附带核对：三个触发器的触发时机与事件确实按设计注册。"""
    offenders = []
    for expected in EXPECTED_TRIGGERS:
        rows = client.query(
            "SELECT action_timing, event_manipulation FROM information_schema.triggers "
            f"WHERE trigger_schema = '{DATABASE}' "
            f"  AND LOWER(trigger_name) = LOWER('{expected['trigger']}')"
        )
        if not rows:
            offenders.append({**expected, "present": False})
            continue
        actual = f"{rows[0][0]} {rows[0][1]}".upper()
        if actual != expected["timing"].upper():
            offenders.append({**expected, "present": True, "actual": actual})
    results.record(
        "triggers_registered",
        "5 个防篡改与水位触发器均按设计注册",
        not offenders,
        checked=len(EXPECTED_TRIGGERS),
        offenders=offenders,
    )


def check_column_naming(client: Client, results: Results) -> None:
    """附加核对：反向扫描违规命名 + 核验 *_account_id 全量外键与 *_by_name 无外键。"""
    all_columns = client.query(
        f"SELECT table_name, column_name, column_type FROM information_schema.columns "
        f"WHERE table_schema = '{DATABASE}'"
    )
    fk_rows = client.query(
        f"SELECT table_name, column_name, referenced_table_name, referenced_column_name "
        f"FROM information_schema.key_column_usage "
        f"WHERE table_schema = '{DATABASE}' AND referenced_table_name IS NOT NULL"
    )
    account_fk_set = {
        f"{tbl.casefold()}.{col.casefold()}"
        for tbl, col, ref_tbl, ref_col in fk_rows
        if ref_tbl.casefold() == "account" and ref_col.casefold() == "account_id"
    }
    any_fk_set = {f"{tbl.casefold()}.{col.casefold()}" for tbl, col, _, _ in fk_rows}

    forbidden_pattern = re.compile(r"(_by|_actor|_operator|_reviewer|_approver|_owner)$", re.IGNORECASE)
    ambiguous_columns = sorted(
        f"{tbl}.{col}"
        for tbl, col, _ in all_columns
        if forbidden_pattern.search(col)
    )
    account_fk_columns = sorted(
        f"{tbl}.{col}" for tbl, col, _ in all_columns if col.endswith("_account_id")
    )
    external_name_columns = sorted(
        f"{tbl}.{col}" for tbl, col, _ in all_columns if col.endswith("_by_name")
    )
    missing_account_fks = sorted(
        col for col in account_fk_columns if col.casefold() not in account_fk_set
    )
    unexpected_name_fks = sorted(
        col for col in external_name_columns if col.casefold() in any_fk_set
    )
    wrong_name_types = sorted(
        f"{tbl}.{col} ({ctype})"
        for tbl, col, ctype in all_columns
        if col.endswith("_by_name") and ctype.casefold() != "varchar(120)"
    )
    passed = (
        not ambiguous_columns
        and not missing_account_fks
        and not unexpected_name_fks
        and not wrong_name_types
        and len(external_name_columns) >= 3
        and len(account_fk_columns) >= 8
    )
    results.record(
        "column_naming_convention",
        "无旧式 *_by 混用列；全部 *_account_id 均有指向 account(account_id) 的外键；全部 *_by_name 无外键且为 VARCHAR(120)",
        passed,
        ambiguous_columns=ambiguous_columns,
        missing_account_fks=missing_account_fks,
        unexpected_name_fks=unexpected_name_fks,
        wrong_name_types=wrong_name_types,
        account_fk_columns=account_fk_columns,
        external_name_columns=external_name_columns,
    )


# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------

def main() -> int:
    parser = argparse.ArgumentParser(description="在隔离的临时 MySQL 8.0 实例上验收 V1 表结构")
    parser.add_argument("--mysqld", type=Path, help="mysqld 可执行文件路径（默认自动探测）")
    parser.add_argument("--keep-evidence", action="store_true", help="失败时也写出证据文件")
    parser.add_argument("--no-write-evidence", action="store_true", help="只读复验模式，不覆写证据文件")
    args = parser.parse_args()

    if not SCHEMA.is_file():
        print(f"FAIL: 找不到 {SCHEMA}", file=sys.stderr)
        return 1

    mysqld = args.mysqld or find_mysqld()
    if not mysqld or not Path(mysqld).is_file():
        print(
            "FAIL: 未找到 mysqld。本脚本需要可用的 MySQL 8.0 服务端；"
            "可用 --mysqld 指定路径。",
            file=sys.stderr,
        )
        return 1
    mysqld = Path(mysqld)
    bin_dir = mysqld.parent
    mysql = bin_dir / ("mysql.exe" if os.name == "nt" else "mysql")
    mysqladmin = bin_dir / ("mysqladmin.exe" if os.name == "nt" else "mysqladmin")
    for tool in (mysql, mysqladmin):
        if not tool.is_file():
            print(f"FAIL: 缺少配套客户端 {tool}", file=sys.stderr)
            return 1

    version = mysql_version(mysqld)
    if "8.0" not in version:
        print(f"FAIL: 需要 MySQL 8.0，实际为：{version}", file=sys.stderr)
        return 1

    results = Results()
    server = IsolatedServer(mysqld, mysqladmin, mysql)
    started_at = datetime.now(timezone.utc)
    status = "failed"
    error_note = ""
    try:
        server.start()
        admin = Client(mysql, server.port, None)
        admin.run_sql(
            f"CREATE DATABASE {DATABASE} DEFAULT CHARACTER SET utf8mb4 COLLATE {COLLATION};"
        )
        admin.run_sql("SET GLOBAL log_bin_trust_function_creators = 1;")
        client = Client(mysql, server.port, DATABASE)

        # 条目 1：一次性建库
        client.run_script(SCHEMA)
        check_schema_load(client, results)

        seed_fixtures(client)

        # 条目 2：统一字符集与排序规则
        check_collations(client, results)

        # 条目 3：负例 + 触发器
        check_negative_cases(client, results)
        check_audit_immutability(client, results)
        check_auth_epoch_trigger(client, results)

        # 条目 4：复合索引
        check_indexes(client, results)
        check_triggers(client, results)
        check_column_naming(client, results)

        status = "passed" if all(check["passed"] for check in results.checks) else "failed"
    except Exception as exc:  # noqa: BLE001 - 需要把环境异常也写进证据
        error_note = f"{type(exc).__name__}: {exc}"
        print(f"FAIL: {error_note}", file=sys.stderr)
    finally:
        try:
            server.stop()
        except Exception as exc:  # noqa: BLE001
            print(f"WARN: 清理临时实例失败：{exc}", file=sys.stderr)

    finished_at = datetime.now(timezone.utc)
    payload = {
        "schemaVersion": "V1",
        "generatedBy": "permission-pilot/tools/verify_schema_v1.py",
        "generatedAt": finished_at.isoformat(),
        "status": status,
        "target": {
            "engine": "MySQL 8.0",
            "version": version,
            "database": DATABASE,
            "collation": COLLATION,
            "isolation": "临时 datadir + 随机端口，验证后关闭并删除",
        },
        "artifacts": {
            "schema": "permission-pilot/src/main/resources/db/migration/V1__schema.sql",
            "schemaSha256": sha256(SCHEMA.read_bytes()).hexdigest(),
        },
        "durationSeconds": round((finished_at - started_at).total_seconds(), 2),
        "summary": {
            "totalChecks": len(results.checks),
            "passed": sum(1 for check in results.checks if check["passed"]),
            "failed": sum(1 for check in results.checks if not check["passed"]),
        },
        "checks": results.checks,
        "error": error_note or None,
    }
    should_write = (not args.no_write_evidence) and (status == "passed" or args.keep_evidence)
    if should_write:
        EVIDENCE.parent.mkdir(parents=True, exist_ok=True)
        EVIDENCE.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print()
    if should_write:
        print(f"证据已写入：{EVIDENCE.relative_to(ROOT)}")
    else:
        print("只读模式或失败未指定 --keep-evidence：未覆写证据文件")
    print(f"结果：{payload['summary']['passed']}/{payload['summary']['totalChecks']} 通过（status={status}）")
    if error_note:
        print(f"环境/执行错误：{error_note}", file=sys.stderr)
    return 0 if status == "passed" else 1


if __name__ == "__main__":
    raise SystemExit(main())
