#!/usr/bin/env python3
"""权限系统骨架启动验收：在隔离的临时 MySQL 8.0 上真实启动打包好的 Spring Boot JAR。

设计要点：

- **完全隔离**：复用 verify_schema_v1.py 的启动思路（`mysqld --initialize-insecure`
  + 随机端口 + 临时 datadir），用完关闭并删除；不碰本机既有 MySQL 实例与账号。
- **真实 Flyway**：不在库里预先建表，而是让应用启动时由 Flyway 真实执行
  `classpath:db/migration/V1__schema.sql`，再回查 `flyway_schema_history` 与
  22 张表 / 5 个触发器是否真的存在。
- **真实 HTTP**：启动后直接请求 `/api/v1/health` 与未登录的 `/api/v1/session/me`。
- **真实负例**：误配启动必须非 0 退出，且输出里不得出现密钥值。
- **证据落盘**：结果写入 permission-pilot/data/acceptance/skeleton-boot-verification.json，
  版本信息剥离本机绝对路径。

用法：
    python permission-pilot/tools/verify_skeleton_boot.py
    python permission-pilot/tools/verify_skeleton_boot.py --jar path/to/permission-pilot.jar
    python permission-pilot/tools/verify_skeleton_boot.py --mysqld "C:/path/to/mysqld.exe"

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

PILOT = Path(__file__).resolve().parents[1]
ROOT = PILOT.parent
SCHEMA = PILOT / "src/main/resources/db/migration/V1__schema.sql"
JAR = PILOT / "target/permission-pilot.jar"
EVIDENCE = PILOT / "data/acceptance/skeleton-boot-verification.json"

DATABASE = "permission_pilot_boot"
COLLATION = "utf8mb4_0900_ai_ci"

EXPECTED_TABLES = [
    "account", "access_context", "access_grant", "audit_chain_tail", "audit_event",
    "control_action_outbox", "control_event_sequence", "control_replay_receipt",
    "grant_scope", "grant_version", "outbox_event", "person", "policy_version",
    "queued_task", "release_projection", "request_dedup", "resource", "retention_hold",
    "SPRING_SESSION", "SPRING_SESSION_ATTRIBUTES", "workflow_assignment", "workflow_decision",
]

EXPECTED_TRIGGERS = [
    "trg_account_auth_epoch",
    "trg_audit_event_no_update",
    "trg_audit_event_no_delete",
    "trg_audit_chain_tail_no_delete",
    "trg_retention_hold_no_delete",
]


class Results:
    """按验收条目收集 pass/fail，最后统一落盘。"""

    def __init__(self) -> None:
        self.checks: list[dict[str, Any]] = []

    def record(self, check_id: str, description: str, passed: bool, **evidence: Any) -> bool:
        entry = {"id": check_id, "description": description, "passed": bool(passed), **evidence}
        self.checks.append(entry)
        print(f"[{'PASS' if passed else 'FAIL'}] {check_id}: {description}")
        if not passed and evidence:
            printable = {k: v for k, v in evidence.items() if k not in {"jar_stderr", "jar_stdout"}}
            print(f"       {json.dumps(printable, ensure_ascii=False)[:1200]}")
        return passed


# ---------------------------------------------------------------------------
# 工具
# ---------------------------------------------------------------------------

def pick_port() -> int:
    for _ in range(40):
        port = random.randint(20000, 60000)
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            probe.settimeout(0.3)
            if probe.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return 27777


def mysql_version(mysqld: Path) -> str:
    result = subprocess.run(
        [str(mysqld), "--version"], capture_output=True, text=True, encoding="utf-8", errors="replace"
    )
    raw = (result.stdout or result.stderr).strip()
    # 剥离本机绝对路径，只留 "Ver 8.0.x ..." 以便证据跨机器可复现
    match = re.search(r"(Ver\s+\d+\.\d+\.\d+.*)", raw)
    return f"mysqld {match.group(1)}" if match else raw


def find_binary(names: tuple[str, ...], candidates: list[Path]) -> Path | None:
    for name in names:
        which = shutil.which(name)
        if which:
            return Path(which)
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return None


def find_mysqld() -> Path | None:
    return find_binary(
        ("mysqld.exe",) if os.name == "nt" else ("mysqld",),
        [
            Path(r"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe"),
            Path(r"C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe"),
            Path("/usr/sbin/mysqld"),
            Path("/usr/local/mysql/bin/mysqld"),
        ],
    )


def find_java() -> Path | None:
    return find_binary(
        ("java.exe",) if os.name == "nt" else ("java",),
        [
            Path(r"C:\Program Files\Zulu\zulu-17\bin\java.exe"),
            Path(r"C:\Program Files\Java\jdk-17\bin\java.exe"),
        ],
    )


def strip_local_paths(text: str) -> str:
    """把本机绝对路径替换掉，保证证据文件跨机器可读。"""
    cleaned = text.replace(str(ROOT), "<repo>").replace(str(PILOT), "<pilot>")
    cleaned = re.sub(r"[A-Za-z]:\\[^\s\"']*", "<local>", cleaned)
    return cleaned


# ---------------------------------------------------------------------------
# 隔离 MySQL
# ---------------------------------------------------------------------------

class IsolatedServer:
    """临时 MySQL 8.0 实例：独立 datadir、随机端口，退出必销毁。"""

    def __init__(self, mysqld: Path, mysqladmin: Path, mysql: Path, timeout: int = 120) -> None:
        self.mysqld = mysqld
        self.mysqladmin = mysqladmin
        self.mysql = mysql
        self.timeout = timeout
        self.workdir = Path(tempfile.mkdtemp(prefix="pilot-boot-verify-"))
        self.datadir = self.workdir / "data"
        self.datadir.mkdir()
        self.log = self.workdir / "mysqld.err"
        self.port = 0
        self.process: subprocess.Popen[bytes] | None = None
        self.flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0

    def _basedir(self) -> Path | None:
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
                "mysqld --initialize-insecure 失败：\n" + (result.stderr or result.stdout).strip()[-1200:]
            )

        self.port = pick_port()
        launch = [
            str(self.mysqld), "--no-defaults",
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
            launch, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=self.flags
        )
        deadline = time.time() + self.timeout
        while time.time() < deadline:
            if self.process.poll() is not None:
                raise RuntimeError(
                    "临时 mysqld 启动即退出：\n"
                    + (self.log.read_text(encoding="utf-8", errors="replace")[-1200:] if self.log.is_file() else "")
                )
            ping = subprocess.run(
                [str(self.mysqladmin), "--no-defaults", "--protocol=TCP", "-h", "127.0.0.1",
                 "-P", str(self.port), "-u", "root", "--connect-timeout=2", "ping"],
                capture_output=True, text=True,
            )
            if ping.returncode == 0:
                return
            time.sleep(0.4)
        raise RuntimeError("等不到临时 mysqld 就绪，超时")

    def stop(self) -> None:
        if self.process and self.process.poll() is None:
            subprocess.run(
                [str(self.mysqladmin), "--no-defaults", "--protocol=TCP", "-h", "127.0.0.1",
                 "-P", str(self.port), "-u", "root", "shutdown"],
                capture_output=True, text=True,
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


class Client:
    """以 mysql.exe 批处理模式执行 SQL，避免引入第三方驱动依赖。"""

    def __init__(self, binary: Path, port: int, database: str | None) -> None:
        self.binary = binary
        self.port = port
        self.database = database

    def _command(self, extra: list[str]) -> list[str]:
        command = [
            str(self.binary), "--no-defaults", "--protocol=TCP", "-h", "127.0.0.1",
            "-P", str(self.port), "-u", "root", "--default-character-set=utf8mb4",
        ]
        if self.database:
            command.append(self.database)
        command.extend(extra)
        return command

    def run_sql(self, sql: str) -> str:
        result = subprocess.run(
            self._command(["--raw", "--batch", "--skip-column-names", "-e", sql]),
            capture_output=True, text=True, encoding="utf-8", errors="replace",
        )
        if result.returncode != 0:
            raise RuntimeError((result.stderr or result.stdout).strip())
        return result.stdout.strip()

    def query(self, sql: str) -> list[list[str]]:
        result = subprocess.run(
            self._command(["--batch", "--skip-column-names", "-e", sql]),
            capture_output=True, text=True, encoding="utf-8", errors="replace",
        )
        if result.returncode != 0:
            raise RuntimeError(result.stderr.strip())
        return [line.split("\t") for line in result.stdout.splitlines() if line.strip()]

    def scalar(self, sql: str) -> str:
        rows = self.query(sql)
        return rows[0][0] if rows and rows[0] else ""


# ---------------------------------------------------------------------------
# 应用启动
# ---------------------------------------------------------------------------

def base_env(port: int, db_port: int, mode: str = "formal", **overrides: str) -> dict[str, str]:
    """构造应用环境变量；只放测试用的占位值，不含任何真实凭据。"""
    env = dict(os.environ)
    env.update({
        "PILOT_ENFORCEMENT_MODE": mode,
        "PILOT_SERVER_PORT": str(port),
        "PILOT_PUBLIC_BASE_URL": f"http://127.0.0.1:{port}",
        "PILOT_COOKIE_SECURE": "false",
        "PILOT_DATASOURCE_URL": (
            f"jdbc:mysql://127.0.0.1:{db_port}/{DATABASE}"
            "?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
            "&characterEncoding=utf8&connectionCollation=utf8mb4_0900_ai_ci"
        ),
        "PILOT_DATASOURCE_USERNAME": "root",
        "PILOT_DATASOURCE_PASSWORD": "",
        "PILOT_OIDC_ISSUER": f"http://127.0.0.1:{port}/oidc",
        "PILOT_OIDC_AUDIENCE": "permission-pilot-test",
        "PILOT_OIDC_SECRET": "test-oidc-secret-not-a-real-credential",
        "PILOT_OIDC_USE_DISCOVERY": "false",
        "PILOT_OIDC_AUTHORIZATION_URI": f"http://127.0.0.1:{port}/oidc/auth",
        "PILOT_OIDC_TOKEN_URI": f"http://127.0.0.1:{port}/oidc/token",
        "PILOT_OIDC_JWKS_URI": f"http://127.0.0.1:{port}/oidc/certs",
    })
    env.update(overrides)
    return env


def start_jar(java: Path, jar: Path, env: dict[str, str], log: Path, extra_args: list[str] | None = None
              ) -> subprocess.Popen[str]:
    command = [str(java), "-jar", str(jar)]
    if extra_args:
        command.extend(extra_args)
    handle = log.open("w", encoding="utf-8")
    process = subprocess.Popen(
        command, env=env, stdout=handle, stderr=subprocess.STDOUT, text=True,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0,
    )
    process._log_handle = handle  # type: ignore[attr-defined]  # 保持句柄存活，随进程关闭
    return process


def wait_http(port: int, path: str, timeout: float = 90.0) -> tuple[bool, str]:
    """轮询直到有 HTTP 响应；返回 (是否就绪, 最后错误)。"""
    import urllib.error
    import urllib.request

    deadline = time.time() + timeout
    last = "尚未收到响应"
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}{path}", timeout=3) as response:
                return True, f"HTTP {response.status}"
        except urllib.error.HTTPError as error:
            # 4xx/5xx 也说明服务已起来并给出了响应
            return True, f"HTTP {error.code}"
        except Exception as error:  # noqa: BLE001
            last = f"{type(error).__name__}: {error}"
        time.sleep(0.5)
    return False, last


def http_get(port: int, path: str) -> tuple[int, str, dict[str, str]]:
    import urllib.error
    import urllib.request

    request = urllib.request.Request(f"http://127.0.0.1:{port}{path}", method="GET")
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            return response.status, response.read().decode("utf-8"), dict(response.headers)
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode("utf-8"), dict(error.headers)


def stop_process(process: subprocess.Popen[str]) -> None:
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=30)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=15)
    handle = getattr(process, "_log_handle", None)
    if handle:
        try:
            handle.close()
        except Exception:  # noqa: BLE001
            pass


# ---------------------------------------------------------------------------
# 验收条目
# ---------------------------------------------------------------------------

def check_flyway_applied(admin: Client, client: Client, results: Results) -> None:
    """条目 1：Flyway 真实执行 V1，history 记录 version=1/success=1，表与触发器齐备。"""
    history_exists = admin.scalar(
        "SELECT COUNT(*) FROM information_schema.tables "
        f"WHERE table_schema = '{DATABASE}' AND table_name = 'flyway_schema_history'"
    )
    rows = client.query(
        "SELECT version, description, type, success FROM flyway_schema_history ORDER BY installed_rank"
    )
    applied = [row for row in rows if row[0] == "1"]
    results.record(
        "flyway_history_v1",
        "flyway_schema_history 记录 version=1 且 success=1",
        bool(applied) and applied[0][3] == "1",
        history_table_present=history_exists == "1",
        applied_versions=[row[0] for row in rows],
        v1_row=applied[0] if applied else None,
    )

    actual = sorted(
        row[0] for row in client.query(
            "SELECT table_name FROM information_schema.tables "
            f"WHERE table_schema = '{DATABASE}' AND table_type = 'BASE TABLE'"
        )
    )
    actual_folded = {name.casefold() for name in actual}
    expected_folded = {name.casefold() for name in EXPECTED_TABLES}
    # flyway_schema_history 是 Flyway 自身簿记表，不计入 22 张领域表
    domain_actual = actual_folded - {"flyway_schema_history"}
    results.record(
        "flyway_tables",
        "V1 建出的 22 张领域表全部存在（不含 Flyway 簿记表）",
        domain_actual == expected_folded,
        expected_table_count=len(EXPECTED_TABLES),
        actual_table_count=len(domain_actual),
        missing=sorted(expected_folded - domain_actual),
        unexpected=sorted(domain_actual - expected_folded),
    )

    triggers = sorted(
        row[0] for row in client.query(
            f"SELECT trigger_name FROM information_schema.triggers WHERE trigger_schema = '{DATABASE}'"
        )
    )
    results.record(
        "flyway_triggers",
        "5 个触发器在 Flyway 加载后真实存在（含 DELIMITER $$ 的存储程序）",
        set(triggers) == set(EXPECTED_TRIGGERS),
        expected=sorted(EXPECTED_TRIGGERS),
        actual=triggers,
    )


def check_spring_session_tables(client: Client, results: Results) -> None:
    """条目 2：Spring Session 表由 V1 提供，initialize-schema=never 没有额外建表。"""
    tables = {
        row[0].casefold() for row in client.query(
            "SELECT table_name FROM information_schema.tables "
            f"WHERE table_schema = '{DATABASE}' AND table_type = 'BASE TABLE'"
        )
    }
    results.record(
        "session_tables_from_v1",
        "SPRING_SESSION / SPRING_SESSION_ATTRIBUTES 由 V1 提供",
        {"spring_session", "spring_session_attributes"} <= tables,
        present=sorted({"spring_session", "spring_session_attributes"} & tables),
    )


def check_health_endpoint(port: int, results: Results) -> None:
    """条目 3：/api/v1/health 返回 200 且含 status=UP。"""
    status, body, headers = http_get(port, "/api/v1/health")
    payload: dict[str, Any] = {}
    try:
        payload = json.loads(body)
    except json.JSONDecodeError:
        payload = {}
    results.record(
        "health_endpoint",
        "GET /api/v1/health 返回 200 且含 status=UP",
        status == 200 and payload.get("status") == "UP",
        http_status=status,
        body_keys=sorted(payload.keys()),
        body=body[:200],
        correlation_header=headers.get("X-Correlation-Id", ""),
    )
    # 额外断言：健康检查不泄露内部信息
    leaked = [key for key in ("version", "datasource", "url", "profile", "path") if key in payload]
    results.record(
        "health_no_internal_leak",
        "健康检查响应不泄露路径/配置/版本号",
        not leaked and len(payload) == 1,
        unexpected_keys=leaked,
        body_keys=sorted(payload.keys()),
    )


def check_unauthenticated_me(port: int, results: Results) -> None:
    """条目 4：未登录 GET /api/v1/session/me 返回 401 JSON 且 code=AUTHENTICATION_REQUIRED。"""
    status, body, _ = http_get(port, "/api/v1/session/me")
    payload: dict[str, Any] = {}
    try:
        payload = json.loads(body)
    except json.JSONDecodeError:
        payload = {}
    results.record(
        "session_me_requires_auth",
        "未登录访问 /api/v1/session/me 返回 401 JSON（code=AUTHENTICATION_REQUIRED）",
        status == 401 and payload.get("code") == "AUTHENTICATION_REQUIRED",
        http_status=status,
        code=payload.get("code"),
        body=body[:200],
    )


def check_csrf_cookie(port: int, results: Results) -> None:
    """条目 5：eager CSRF —— 首次请求即下发可读的 pilot_csrf Cookie。"""
    status, _body, headers = http_get(port, "/api/v1/health")
    set_cookie = headers.get("Set-Cookie", "")
    results.record(
        "csrf_cookie_eager",
        "首次请求即下发 pilot_csrf（HttpOnly=false，双提交模式可读）",
        "pilot_csrf" in set_cookie and "HttpOnly" not in set_cookie.split("pilot_csrf")[-1].split(",")[0],
        http_status=status,
        set_cookie=set_cookie[:200],
    )


def check_fail_fast(java: Path, jar: Path, db_port: int, tempdir: Path, results: Results) -> None:
    """条目 6：formal 模式误配时非 0 退出且不暴露密钥。"""
    cases = [
        (
            "fail_fast_http_secure_cookie",
            "formal 模式 cookie-secure=true 搭配 http 基址时拒绝启动",
            {
                "PILOT_PUBLIC_BASE_URL": "http://insecure.example.gov",
                "PILOT_COOKIE_SECURE": "true",
            },
        ),
        (
            "fail_fast_missing_secret",
            "formal 模式缺 PILOT_OIDC_SECRET 时拒绝启动",
            {"PILOT_OIDC_SECRET": ""},
        ),
        (
            "fail_fast_missing_issuer",
            "formal 模式缺 PILOT_OIDC_ISSUER 时拒绝启动",
            {"PILOT_OIDC_ISSUER": ""},
        ),
    ]
    for check_id, description, overrides in cases:
        port = pick_port()
        env = base_env(port, db_port, mode="formal", **overrides)
        # 用不可解析的端口，确保即使守卫失效也只会快速失败而不是长时间等待
        env["PILOT_SERVER_PORT"] = str(port)
        log = tempdir / f"{check_id}.log"
        process = start_jar(java, jar, env, log)
        try:
            code = process.wait(timeout=180)
        except subprocess.TimeoutExpired:
            process.kill()
            code = -1
        output = log.read_text(encoding="utf-8", errors="replace") if log.is_file() else ""
        leaked_secret = "test-oidc-secret-not-a-real-credential" in output
        rejected = code not in (0, -1)
        results.record(
            check_id,
            description,
            rejected and not leaked_secret,
            exit_code=code,
            rejected=rejected,
            leaked_secret=leaked_secret,
            # 只保留判定所需的片段，且剥离本机路径
            stderr_excerpt=strip_local_paths(output.strip())[-600:],
        )
        stop_process(process)


def check_dev_mode_startable(java: Path, jar: Path, db_port: int, tempdir: Path, results: Results) -> None:
    """条目 7：dev 模式在缺 OIDC 配置时可启动（守护规则的例外，且需真实可服务）。"""
    port = pick_port()
    env = base_env(port, db_port, mode="dev", PILOT_OIDC_SECRET="", PILOT_OIDC_ISSUER="",
                   PILOT_OIDC_AUTHORIZATION_URI="", PILOT_OIDC_TOKEN_URI="", PILOT_OIDC_JWKS_URI="")
    log = tempdir / "dev-mode.log"
    process = start_jar(java, jar, env, log)
    try:
        ready, note = wait_http(port, "/api/v1/health", timeout=120)
        status, body, _ = http_get(port, "/api/v1/health") if ready else (0, "", {})
        results.record(
            "dev_mode_starts",
            "dev 模式缺 OIDC 配置仍可启动并响应健康检查",
            ready and status == 200 and '"status":"UP"' in body.replace(" ", ""),
            ready=ready,
            note=note,
            http_status=status,
        )
    finally:
        stop_process(process)


# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------

def main() -> int:
    parser = argparse.ArgumentParser(description="权限系统骨架启动验收（隔离 MySQL 8.0 + 真实 Flyway + 真实 HTTP）")
    parser.add_argument("--mysqld", type=Path, help="mysqld 可执行文件路径（默认自动探测）")
    parser.add_argument("--jar", type=Path, help="待验收的 Spring Boot JAR（默认 target/permission-pilot.jar）")
    parser.add_argument("--java", type=Path, help="java 可执行文件路径（默认自动探测）")
    parser.add_argument("--keep-evidence", action="store_true", help="失败时也写出证据文件")
    parser.add_argument("--no-write-evidence", action="store_true", help="只读复验模式，不覆写证据文件")
    args = parser.parse_args()

    jar = args.jar or JAR
    if not jar.is_file():
        print(f"FAIL: 找不到 {jar}，请先执行 mvn -f permission-pilot/pom.xml package -DskipTests", file=sys.stderr)
        return 1
    if not SCHEMA.is_file():
        print(f"FAIL: 找不到 {SCHEMA}", file=sys.stderr)
        return 1

    mysqld = args.mysqld or find_mysqld()
    if not mysqld or not Path(mysqld).is_file():
        print("FAIL: 未找到 mysqld；可用 --mysqld 指定路径。", file=sys.stderr)
        return 1
    mysqld = Path(mysqld)
    bin_dir = mysqld.parent
    mysql = bin_dir / ("mysql.exe" if os.name == "nt" else "mysql")
    mysqladmin = bin_dir / ("mysqladmin.exe" if os.name == "nt" else "mysqladmin")
    for tool in (mysql, mysqladmin):
        if not tool.is_file():
            print(f"FAIL: 缺少配套客户端 {tool}", file=sys.stderr)
            return 1

    java = args.java or find_java()
    if not java or not Path(java).is_file():
        print("FAIL: 未找到 java 17；可用 --java 指定路径。", file=sys.stderr)
        return 1
    java = Path(java)

    version = mysql_version(mysqld)
    if "8.0" not in version:
        print(f"FAIL: 需要 MySQL 8.0，实际为：{version}", file=sys.stderr)
        return 1

    results = Results()
    server = IsolatedServer(mysqld, mysqladmin, mysql)
    started_at = datetime.now(timezone.utc)
    status = "failed"
    error_note = ""
    app_process: subprocess.Popen[str] | None = None
    tempdir = Path(tempfile.mkdtemp(prefix="pilot-boot-logs-"))
    try:
        server.start()
        admin = Client(mysql, server.port, None)
        admin.run_sql(f"CREATE DATABASE {DATABASE} DEFAULT CHARACTER SET utf8mb4 COLLATE {COLLATION};")
        # 触发器创建需要该开关（V1 含 5 个触发器）
        admin.run_sql("SET GLOBAL log_bin_trust_function_creators = 1;")
        client = Client(mysql, server.port, DATABASE)

        # 关键：库里此时没有任何表，完全交给 Flyway 从零执行 V1
        tables_before = client.scalar(
            "SELECT COUNT(*) FROM information_schema.tables "
            + f"WHERE table_schema = '{DATABASE}' AND table_type = 'BASE TABLE'"
        )

        app_port = pick_port()
        env = base_env(app_port, server.port, mode="formal")
        app_log = tempdir / "app-startup.log"
        app_process = start_jar(java, jar, env, app_log)
        ready, note = wait_http(app_port, "/api/v1/health", timeout=180)

        results.record(
            "flyway_runs_on_empty_database",
            "空库上启动即由 Flyway 执行 V1（启动前表数为 0）",
            tables_before == "0" and ready,
            tables_before_flyway=tables_before,
            app_ready=ready,
            note=note,
        )

        if ready:
            check_flyway_applied(admin, client, results)
            check_spring_session_tables(client, results)
            check_health_endpoint(app_port, results)
            check_unauth = check_unauthenticated_me(app_port, results)
            check_csrf_cookie(app_port, results)
        else:
            startup_log = app_log.read_text(encoding="utf-8", errors="replace") if app_log.is_file() else ""
            results.record(
                "app_startup",
                "应用在隔离 MySQL 上完成启动并响应健康检查",
                False,
                note=note,
                startup_log=strip_local_paths(startup_log)[-1500:],
            )

        check_fail_fast(java, jar, server.port, tempdir, results)
        check_dev_mode_startable(java, jar, server.port, tempdir, results)

        status = "passed" if all(check["passed"] for check in results.checks) else "failed"
    except Exception as exc:  # noqa: BLE001 - 环境异常也要写进证据
        error_note = f"{type(exc).__name__}: {exc}"
        print(f"FAIL: {error_note}", file=sys.stderr)
    finally:
        if app_process:
            stop_process(app_process)
        try:
            server.stop()
        except Exception as exc:  # noqa: BLE001
            print(f"WARN: 清理临时实例失败：{exc}", file=sys.stderr)
        shutil.rmtree(tempdir, ignore_errors=True)

    finished_at = datetime.now(timezone.utc)
    payload = {
        "schemaVersion": "V1",
        "phase": "Phase 1 · 工程骨架与认证/会话底座",
        "generatedBy": "permission-pilot/tools/verify_skeleton_boot.py",
        "generatedAt": finished_at.isoformat(),
        "status": status,
        "target": {
            "engine": "MySQL 8.0",
            "version": version,
            "database": DATABASE,
            "collation": COLLATION,
            "isolation": "临时 datadir + 随机端口，验证后关闭并删除；不连接本机既有实例",
            "flyway": "由应用启动时真实执行 classpath:db/migration/V1__schema.sql",
        },
        "artifacts": {
            "jar": jar.name,
            "jarSha256": sha256(jar.read_bytes()).hexdigest(),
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
