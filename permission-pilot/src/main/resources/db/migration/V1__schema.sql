-- =============================================================================
-- 权限系统数据库表结构基线 V1（MySQL 8.0）
-- =============================================================================
-- 目标平台：MySQL 8.0 / InnoDB
-- 字符集：全库统一 utf8mb4，排序规则统一 utf8mb4_0900_ai_ci
--
-- 本基线直接按修正后的设计落地，用于取代历史上存在缺陷的草案。相对旧草案的
-- 7 项修正见 permission-pilot/docs/01-权限系统数据库表结构设计说明.md：
--   1. 所有表（含 SPRING_SESSION*）显式声明 ENGINE/CHARSET/COLLATE；
--   2. 只保留 Spring Session JDBC 标准会话表，删除 pilot_session / pilot_auth_request；
--   3. account 暴露 (account_id, person_id) 唯一键，并由四张表以组合外键锁定归属；
--   4. 热路径与运维复合索引一步到位；
--   5. retention_hold 以 RELEASED 状态支持可审计解除，禁止物理删除；
--   6. 系统账号外键统一 *_account_id，外部签批人姓名统一 *_by_name；
--   7. 防篡改与恢复控制表的 CHECK 约束补齐。
--
-- 本文件只建表与触发器，不建库；由 Flyway / 验收脚本先选定目标 schema。
-- =============================================================================

SET NAMES utf8mb4;

-- =============================================================================
-- 领域一：身份主体（person / account / resource）
-- =============================================================================

-- 自然人。person_id 是稳定标识，不随账号增删变化。
CREATE TABLE person (
  person_id      VARCHAR(64)  NOT NULL COMMENT '自然人稳定标识',
  full_name      VARCHAR(120) NOT NULL COMMENT '姓名',
  status         VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE' COMMENT '人员状态',
  external_ref   VARCHAR(120) NULL     COMMENT '外部人事系统引用号',
  created_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (person_id),
  CONSTRAINT ck_person_status CHECK (status IN ('ACTIVE', 'INACTIVE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='自然人主数据';

-- 系统账号。(account_id, person_id) 必须一一绑定，任何下游表都以该组合外键
-- 引用账号，杜绝 person_id 漂移错配。auth_epoch 是会话失效水位：账号一旦离开
-- ACTIVE，触发器 trg_account_auth_epoch 就递增该值，使旧会话整体失效。
CREATE TABLE account (
  account_id     VARCHAR(64)  NOT NULL COMMENT '账号标识（系统内唯一）',
  person_id      VARCHAR(64)  NOT NULL COMMENT '绑定的自然人标识',
  login_name     VARCHAR(120) NOT NULL COMMENT '登录名',
  status         VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE' COMMENT '账号状态',
  auth_epoch     BIGINT       NOT NULL DEFAULT 0 COMMENT '认证纪元，离开 ACTIVE 时自增',
  created_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (account_id),
  UNIQUE KEY uq_account_login_name (login_name),
  UNIQUE KEY uq_account_id_person (account_id, person_id),
  CONSTRAINT ck_account_status CHECK (status IN ('ACTIVE', 'SUSPENDED', 'LOCKED', 'CLOSED')),
  CONSTRAINT ck_account_auth_epoch CHECK (auth_epoch >= 0),
  CONSTRAINT fk_account_person FOREIGN KEY (person_id) REFERENCES person (person_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='系统账号；组合唯一键供下游组合外键引用';

-- 受管资源。权限授予、审计留痕、留存冻结都以 resource_id 作为锚点。
CREATE TABLE resource (
  resource_id    VARCHAR(64)  NOT NULL COMMENT '资源稳定标识',
  resource_type  VARCHAR(32)  NOT NULL COMMENT '资源类型',
  display_name   VARCHAR(200) NOT NULL COMMENT '展示名称',
  status         VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE' COMMENT '资源状态',
  created_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (resource_id),
  KEY idx_resource_type_status (resource_type, status),
  CONSTRAINT ck_resource_type CHECK (
    resource_type IN ('INSTITUTION', 'DOCUMENT', 'POLICY', 'DOWNLOAD', 'REPORT', 'PORTAL_SECTION')
  ),
  CONSTRAINT ck_resource_status CHECK (status IN ('ACTIVE', 'ARCHIVED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='受管资源目录';

-- =============================================================================
-- 领域二：制度与授权（policy_version / access_context / access_grant /
--                         grant_version / grant_scope）
-- =============================================================================

-- 制度版本。*_account_id 指向系统账号并建外键；*_by_name 只记录外部纸质/公文
-- 签批人姓名，两者不得复用同名列。
CREATE TABLE policy_version (
  policy_id                VARCHAR(64)  NOT NULL COMMENT '制度标识',
  version_no               INT          NOT NULL COMMENT '版本号',
  title                    VARCHAR(200) NOT NULL COMMENT '制度标题',
  status                   VARCHAR(16)  NOT NULL COMMENT '版本状态',
  approved_by_name         VARCHAR(120) NULL     COMMENT '外部签批人姓名（非系统账号）',
  created_by_account_id    VARCHAR(64)  NULL     COMMENT '创建账号',
  published_by_account_id  VARCHAR(64)  NULL     COMMENT '发布账号',
  withdrawn_by_account_id  VARCHAR(64)  NULL     COMMENT '撤回账号',
  published_at             DATETIME(6)  NULL,
  withdrawn_at             DATETIME(6)  NULL,
  created_at               DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at               DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (policy_id, version_no),
  KEY idx_policy_version_status (policy_id, status),
  CONSTRAINT ck_policy_version_no CHECK (version_no > 0),
  CONSTRAINT ck_policy_version_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'SUPERSEDED', 'WITHDRAWN')),
  CONSTRAINT ck_policy_version_withdrawal CHECK (
    (status = 'WITHDRAWN' AND withdrawn_at IS NOT NULL AND withdrawn_by_account_id IS NOT NULL)
    OR (status <> 'WITHDRAWN' AND withdrawn_at IS NULL AND withdrawn_by_account_id IS NULL)
  ),
  CONSTRAINT fk_policy_version_created_by FOREIGN KEY (created_by_account_id) REFERENCES account (account_id),
  CONSTRAINT fk_policy_version_published_by FOREIGN KEY (published_by_account_id) REFERENCES account (account_id),
  CONSTRAINT fk_policy_version_withdrawn_by FOREIGN KEY (withdrawn_by_account_id) REFERENCES account (account_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='制度版本；外部签批人以 *_by_name 记录';

-- 访问上下文：账号在某个业务上下文内的可用性区间。
-- (account_id, person_id) 组合外键锁定归属，避免 person_id 被改写后越权。
CREATE TABLE access_context (
  context_id               VARCHAR(64) NOT NULL COMMENT '上下文标识',
  account_id               VARCHAR(64) NOT NULL COMMENT '账号标识',
  person_id                VARCHAR(64) NOT NULL COMMENT '自然人标识',
  context_code             VARCHAR(64) NOT NULL COMMENT '上下文编码',
  status                   VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' COMMENT '上下文状态',
  valid_from               DATETIME(6) NOT NULL COMMENT '生效时间',
  valid_to                 DATETIME(6) NOT NULL COMMENT '失效时间',
  requested_by_account_id  VARCHAR(64) NULL     COMMENT '申请账号',
  approved_by_account_id   VARCHAR(64) NULL     COMMENT '审批账号',
  created_at               DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at               DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (context_id),
  UNIQUE KEY uq_context_account_code (account_id, context_code),
  UNIQUE KEY uq_context_id_account_person (context_id, account_id, person_id),
  KEY idx_context_account_status_valid (account_id, status, valid_to),
  CONSTRAINT ck_context_status CHECK (status IN ('ACTIVE', 'SUSPENDED', 'CLOSED')),
  CONSTRAINT ck_context_validity CHECK (valid_to > valid_from),
  CONSTRAINT fk_context_account_person FOREIGN KEY (account_id, person_id) REFERENCES account (account_id, person_id),
  CONSTRAINT fk_context_requested_by FOREIGN KEY (requested_by_account_id) REFERENCES account (account_id),
  CONSTRAINT fk_context_approved_by FOREIGN KEY (approved_by_account_id) REFERENCES account (account_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='访问上下文；组合外键锁定 (account_id, person_id)';

-- 访问授予：账号在上下文内获得的授权。
CREATE TABLE access_grant (
  grant_id              VARCHAR(64) NOT NULL COMMENT '授予标识',
  account_id            VARCHAR(64) NOT NULL COMMENT '账号标识',
  person_id             VARCHAR(64) NOT NULL COMMENT '自然人标识',
  context_id            VARCHAR(64) NOT NULL COMMENT '所属上下文',
  grant_code            VARCHAR(64) NOT NULL COMMENT '授予编码',
  status                VARCHAR(16) NOT NULL DEFAULT 'PENDING' COMMENT '授予状态',
  valid_from            DATETIME(6) NOT NULL COMMENT '生效时间',
  valid_to              DATETIME(6) NOT NULL COMMENT '失效时间',
  created_by_account_id VARCHAR(64) NULL     COMMENT '创建账号',
  created_at            DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at            DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (grant_id),
  UNIQUE KEY uq_grant_account_context_code (account_id, context_id, grant_code),
  KEY idx_grant_account_ctx_status (account_id, context_id, status),
  CONSTRAINT ck_grant_status CHECK (status IN ('PENDING', 'ACTIVE', 'REVOKED', 'EXPIRED')),
  CONSTRAINT ck_grant_validity CHECK (valid_to > valid_from),
  CONSTRAINT fk_grant_account_person FOREIGN KEY (account_id, person_id) REFERENCES account (account_id, person_id),
  CONSTRAINT fk_grant_context FOREIGN KEY (context_id, account_id, person_id)
    REFERENCES access_context (context_id, account_id, person_id),
  CONSTRAINT fk_grant_created_by FOREIGN KEY (created_by_account_id) REFERENCES account (account_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='访问授予；组合外键锁定 (account_id, person_id)';

-- 授予版本：授予内容按版本演进，审批签批人只落姓名，不落系统账号。
CREATE TABLE grant_version (
  grant_version_id      VARCHAR(64) NOT NULL COMMENT '授予版本标识',
  grant_id              VARCHAR(64) NOT NULL COMMENT '所属授予',
  version_no            INT         NOT NULL COMMENT '版本号',
  status                VARCHAR(16) NOT NULL DEFAULT 'DRAFT' COMMENT '版本状态',
  valid_from            DATETIME(6) NOT NULL COMMENT '生效时间',
  valid_to              DATETIME(6) NOT NULL COMMENT '失效时间',
  approved_by_name      VARCHAR(120) NULL    COMMENT '外部签批人姓名（非系统账号）',
  reviewed_by_name      VARCHAR(120) NULL    COMMENT '外部复核人姓名（非系统账号）',
  created_by_account_id VARCHAR(64) NULL     COMMENT '创建账号',
  created_at            DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at            DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (grant_version_id),
  UNIQUE KEY uq_grant_version_no (grant_id, version_no),
  KEY idx_grant_version_grant_status_valid (grant_id, status, valid_to),
  CONSTRAINT ck_grant_version_no CHECK (version_no > 0),
  CONSTRAINT ck_grant_version_status CHECK (
    status IN ('DRAFT', 'APPROVED', 'PUBLISHED', 'SUPERSEDED', 'WITHDRAWN')
  ),
  CONSTRAINT ck_grant_version_validity CHECK (valid_to > valid_from),
  CONSTRAINT fk_grant_version_grant FOREIGN KEY (grant_id) REFERENCES access_grant (grant_id),
  CONSTRAINT fk_grant_version_created_by FOREIGN KEY (created_by_account_id) REFERENCES account (account_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='授予版本；外部签批人以 *_by_name 记录';

-- 授予明细：版本对资源与操作的授权项。
CREATE TABLE grant_scope (
  scope_id         VARCHAR(64) NOT NULL COMMENT '明细标识',
  grant_version_id VARCHAR(64) NOT NULL COMMENT '所属授予版本',
  resource_id      VARCHAR(64) NOT NULL COMMENT '受管资源',
  operation_code   VARCHAR(32) NOT NULL COMMENT '操作编码',
  effect           VARCHAR(8)  NOT NULL DEFAULT 'ALLOW' COMMENT '判定效果',
  created_at       DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (scope_id),
  UNIQUE KEY uq_grant_scope_version_resource_op (grant_version_id, resource_id, operation_code),
  KEY idx_grant_scope_resource_op (resource_id, operation_code),
  CONSTRAINT ck_grant_scope_effect CHECK (effect IN ('ALLOW', 'DENY')),
  CONSTRAINT ck_grant_scope_operation CHECK (operation_code IN ('READ', 'WRITE', 'PUBLISH', 'APPROVE', 'DELETE')),
  CONSTRAINT fk_grant_scope_version FOREIGN KEY (grant_version_id) REFERENCES grant_version (grant_version_id),
  CONSTRAINT fk_grant_scope_resource FOREIGN KEY (resource_id) REFERENCES resource (resource_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='授予明细；热路径索引覆盖 (resource_id, operation_code)';

-- =============================================================================
-- 领域三：共享会话（Spring Session JDBC 标准表）
-- 仅保留这一套；历史 pilot_session / pilot_auth_request 不再建表。
-- =============================================================================

CREATE TABLE SPRING_SESSION (
  PRIMARY_ID            CHAR(36)    NOT NULL,
  SESSION_ID            CHAR(36)    NOT NULL,
  CREATION_TIME         BIGINT      NOT NULL,
  LAST_ACCESS_TIME      BIGINT      NOT NULL,
  MAX_INACTIVE_INTERVAL INT         NOT NULL,
  EXPIRY_TIME           BIGINT      NOT NULL,
  PRINCIPAL_NAME        VARCHAR(100) NULL,
  CONSTRAINT SPRING_SESSION_PK PRIMARY KEY (PRIMARY_ID)
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='Spring Session JDBC 会话主表';

CREATE UNIQUE INDEX SPRING_SESSION_IX1 ON SPRING_SESSION (SESSION_ID);
CREATE INDEX SPRING_SESSION_IX2 ON SPRING_SESSION (EXPIRY_TIME);
CREATE INDEX SPRING_SESSION_IX3 ON SPRING_SESSION (PRINCIPAL_NAME);

CREATE TABLE SPRING_SESSION_ATTRIBUTES (
  SESSION_PRIMARY_ID CHAR(36)     NOT NULL,
  ATTRIBUTE_NAME     VARCHAR(200) NOT NULL,
  ATTRIBUTE_BYTES    BLOB         NOT NULL,
  CONSTRAINT SPRING_SESSION_ATTRIBUTES_PK PRIMARY KEY (SESSION_PRIMARY_ID, ATTRIBUTE_NAME),
  CONSTRAINT SPRING_SESSION_ATTRIBUTES_FK FOREIGN KEY (SESSION_PRIMARY_ID)
    REFERENCES SPRING_SESSION (PRIMARY_ID) ON DELETE CASCADE
) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='Spring Session JDBC 会话属性表';

-- =============================================================================
-- 领域四：审批工作流（workflow_assignment / workflow_decision / request_dedup）
-- =============================================================================

CREATE TABLE workflow_assignment (
  assignment_id         VARCHAR(64) NOT NULL COMMENT '分派标识',
  account_id            VARCHAR(64) NOT NULL COMMENT '承办账号',
  person_id             VARCHAR(64) NOT NULL COMMENT '承办自然人',
  workflow_key          VARCHAR(64) NOT NULL COMMENT '流程标识',
  status                VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' COMMENT '分派状态',
  valid_from            DATETIME(6) NOT NULL COMMENT '生效时间',
  valid_to              DATETIME(6) NOT NULL COMMENT '失效时间',
  created_by_account_id VARCHAR(64) NULL     COMMENT '创建账号',
  created_at            DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at            DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (assignment_id),
  UNIQUE KEY uq_workflow_assignment_actor_key (account_id, workflow_key, valid_from),
  KEY idx_workflow_assignment_account_status (account_id, status),
  CONSTRAINT ck_workflow_assignment_status CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
  CONSTRAINT ck_workflow_assignment_validity CHECK (valid_to > valid_from),
  CONSTRAINT fk_workflow_assignment_account_person FOREIGN KEY (account_id, person_id)
    REFERENCES account (account_id, person_id),
  CONSTRAINT fk_workflow_assignment_created_by FOREIGN KEY (created_by_account_id) REFERENCES account (account_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='审批分派；组合外键锁定 (account_id, person_id)';

CREATE TABLE workflow_decision (
  decision_id          VARCHAR(64) NOT NULL COMMENT '决定标识',
  assignment_id        VARCHAR(64) NOT NULL COMMENT '所属分派',
  account_id           VARCHAR(64) NOT NULL COMMENT '决定账号',
  person_id            VARCHAR(64) NOT NULL COMMENT '决定自然人',
  decision_code        VARCHAR(32) NOT NULL COMMENT '决定类型',
  decided_at           DATETIME(6) NOT NULL COMMENT '决定时间',
  correlation_id       VARCHAR(64) NULL     COMMENT '关联链路标识',
  created_at           DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (decision_id),
  KEY idx_workflow_decision_assignment (assignment_id, decided_at),
  KEY idx_workflow_decision_correlation (correlation_id),
  CONSTRAINT ck_workflow_decision_code CHECK (
    decision_code IN ('APPROVE', 'REJECT', 'RETURN', 'DELEGATE', 'WITHDRAW')
  ),
  CONSTRAINT fk_workflow_decision_account_person FOREIGN KEY (account_id, person_id)
    REFERENCES account (account_id, person_id),
  CONSTRAINT fk_workflow_decision_assignment FOREIGN KEY (assignment_id)
    REFERENCES workflow_assignment (assignment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='审批决定；组合外键锁定 (account_id, person_id)';

-- 请求去重：幂等键的状态直接包含 PENDING/COMPLETED/FAILED 三态。
CREATE TABLE request_dedup (
  dedup_key      VARCHAR(128) NOT NULL COMMENT '幂等键',
  status         VARCHAR(16)  NOT NULL DEFAULT 'PENDING' COMMENT '去重状态',
  request_hash   CHAR(64)     NOT NULL COMMENT '请求摘要',
  correlation_id VARCHAR(64)  NULL     COMMENT '关联链路标识',
  created_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (dedup_key),
  KEY idx_request_dedup_status_created (status, created_at),
  CONSTRAINT ck_request_dedup_status CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED')),
  CONSTRAINT ck_request_dedup_hash CHECK (CHAR_LENGTH(request_hash) = 64)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='请求幂等去重；状态含 PENDING/COMPLETED/FAILED';

-- =============================================================================
-- 领域五：异步投递与控制平面恢复（outbox_event / queued_task /
--                                       control_event_sequence /
--                                       control_action_outbox /
--                                       control_replay_receipt）
-- =============================================================================

CREATE TABLE outbox_event (
  event_id     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '事件序号',
  event_type   VARCHAR(32)  NOT NULL COMMENT '事件类型',
  payload      JSON         NULL     COMMENT '事件载荷',
  status       VARCHAR(16)  NOT NULL DEFAULT 'PENDING' COMMENT '投递状态',
  attempts     INT          NOT NULL DEFAULT 0 COMMENT '已尝试次数',
  created_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  published_at DATETIME(6)  NULL,
  PRIMARY KEY (event_id),
  KEY idx_outbox_status_created (status, created_at),
  CONSTRAINT ck_outbox_event_type CHECK (
    event_type IN ('GRANT_CHANGED', 'CONTEXT_CHANGED', 'ACCOUNT_CHANGED', 'POLICY_PUBLISHED', 'SESSION_REVOKED')
  ),
  CONSTRAINT ck_outbox_status CHECK (status IN ('PENDING', 'PUBLISHED', 'FAILED')),
  CONSTRAINT ck_outbox_attempts CHECK (attempts >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='事务性发件箱；按 (status, created_at) 拉取';

CREATE TABLE queued_task (
  task_id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '任务序号',
  grant_version_id VARCHAR(64)  NOT NULL COMMENT '关联授予版本',
  task_type        VARCHAR(32)  NOT NULL COMMENT '任务类型',
  status           VARCHAR(16)  NOT NULL DEFAULT 'QUEUED' COMMENT '任务状态',
  not_before       DATETIME(6)  NOT NULL COMMENT '最早可执行时间',
  attempts         INT          NOT NULL DEFAULT 0 COMMENT '已尝试次数',
  last_error       VARCHAR(400) NULL     COMMENT '最近错误',
  created_at       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (task_id),
  KEY idx_queued_task_grant_status (grant_version_id, status),
  KEY idx_queued_task_status_not_before (status, not_before),
  CONSTRAINT ck_queued_task_status CHECK (status IN ('QUEUED', 'RUNNING', 'DONE', 'FAILED', 'DEAD')),
  CONSTRAINT ck_queued_task_type CHECK (
    task_type IN ('PROVISION', 'REVOKE', 'REBUILD_PROJECTION', 'NOTIFY', 'EXPIRE')
  ),
  CONSTRAINT ck_queued_task_attempts CHECK (attempts >= 0),
  CONSTRAINT fk_queued_task_grant_version FOREIGN KEY (grant_version_id)
    REFERENCES grant_version (grant_version_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='延迟任务队列；索引覆盖版本与到期时间';

-- 控制平面事件序号：单行表，用 CHECK 固定主键为 1。
CREATE TABLE control_event_sequence (
  singleton_id  TINYINT      NOT NULL COMMENT '固定为 1',
  last_event_seq BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '已分配的最大序号',
  updated_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (singleton_id),
  CONSTRAINT ck_control_event_sequence_singleton CHECK (singleton_id = 1),
  CONSTRAINT ck_control_event_sequence_last CHECK (last_event_seq >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='控制平面事件序号；单行约束 singleton_id = 1';

INSERT INTO control_event_sequence (singleton_id, last_event_seq) VALUES (1, 0);

CREATE TABLE control_action_outbox (
  action_id   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '动作序号',
  action_type VARCHAR(32)  NOT NULL COMMENT '动作类型',
  payload     JSON         NULL     COMMENT '动作载荷',
  status      VARCHAR(16)  NOT NULL DEFAULT 'PENDING' COMMENT '投递状态',
  created_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  dispatched_at DATETIME(6) NULL,
  PRIMARY KEY (action_id),
  KEY idx_control_action_outbox_status_created (status, created_at),
  CONSTRAINT ck_control_action_type CHECK (
    action_type IN (
      'GRANT_ISSUE', 'GRANT_REVOKE', 'GRANT_SUSPEND', 'CONTEXT_CLOSE',
      'SESSION_REVOKE', 'POLICY_PUBLISH', 'MANUAL_REPLAY'
    )
  ),
  CONSTRAINT ck_control_action_status CHECK (status IN ('PENDING', 'DISPATCHED', 'FAILED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='控制平面动作发件箱；action_type 枚举受 CHECK 约束';

CREATE TABLE control_replay_receipt (
  receipt_id   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '回执序号',
  action_id    BIGINT UNSIGNED NOT NULL COMMENT '对应控制动作',
  outcome      VARCHAR(16)  NOT NULL COMMENT '重放结果',
  replayed_at  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  detail       VARCHAR(400) NULL     COMMENT '结果说明',
  PRIMARY KEY (receipt_id),
  KEY idx_control_replay_receipt_action (action_id, replayed_at),
  CONSTRAINT ck_control_replay_outcome CHECK (outcome IN ('APPLIED', 'DUPLICATE', 'REJECTED', 'FAILED')),
  CONSTRAINT fk_control_replay_action FOREIGN KEY (action_id)
    REFERENCES control_action_outbox (action_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='控制动作重放回执；outcome 枚举受 CHECK 约束';

-- =============================================================================
-- 领域六：审计与留存（audit_event / audit_chain_tail / retention_hold /
--                     release_projection）
-- =============================================================================

-- 审计事件：只允许追加。event_hash 唯一，哈希链尾由 audit_chain_tail 维护。
-- BEFORE UPDATE / BEFORE DELETE 触发器直接拒绝改写与删除。
CREATE TABLE audit_event (
  event_id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '事件序号',
  event_time       DATETIME(6)  NOT NULL COMMENT '事件时间',
  actor_account_id VARCHAR(64)  NULL     COMMENT '操作账号',
  action_code      VARCHAR(32)  NOT NULL COMMENT '动作编码',
  resource_id      VARCHAR(64)  NULL     COMMENT '受管资源',
  correlation_id   VARCHAR(64)  NULL     COMMENT '关联链路标识',
  event_hash       CHAR(64)     NOT NULL COMMENT '事件哈希（哈希链）',
  prev_hash        CHAR(64)     NULL     COMMENT '前一条事件哈希',
  payload          JSON         NULL     COMMENT '事件载荷',
  created_at       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (event_id),
  UNIQUE KEY uq_audit_event_hash (event_hash),
  KEY idx_audit_correlation (correlation_id),
  KEY idx_audit_resource (resource_id, event_time),
  KEY idx_audit_actor_time (actor_account_id, event_time),
  KEY idx_audit_event_time (event_time),
  CONSTRAINT ck_audit_event_hash_len CHECK (CHAR_LENGTH(event_hash) = 64),
  CONSTRAINT ck_audit_event_prev_hash_len CHECK (prev_hash IS NULL OR CHAR_LENGTH(prev_hash) = 64),
  CONSTRAINT ck_audit_event_action CHECK (
    action_code IN (
      'ACCOUNT_STATUS_CHANGED', 'CONTEXT_CREATED', 'CONTEXT_CLOSED',
      'GRANT_ISSUED', 'GRANT_REVOKED', 'POLICY_PUBLISHED', 'RETENTION_HOLD_CREATED',
      'RETENTION_HOLD_RELEASED', 'PROJECTION_WITHDRAWN'
    )
  ),
  CONSTRAINT fk_audit_event_actor FOREIGN KEY (actor_account_id) REFERENCES account (account_id),
  CONSTRAINT fk_audit_event_resource FOREIGN KEY (resource_id) REFERENCES resource (resource_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='审计事件；只追加，禁改写与删除';

-- 哈希链尾：单行表（singleton_id = 1）。
CREATE TABLE audit_chain_tail (
  singleton_id   TINYINT        NOT NULL COMMENT '固定为 1',
  last_event_hash CHAR(64)     NOT NULL COMMENT '链尾事件哈希',
  last_event_seq BIGINT UNSIGNED NOT NULL COMMENT '链尾事件序号',
  updated_at     DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (singleton_id),
  CONSTRAINT ck_audit_chain_tail_singleton CHECK (singleton_id = 1),
  CONSTRAINT ck_audit_chain_tail_hash_len CHECK (CHAR_LENGTH(last_event_hash) = 64)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='审计哈希链尾；单行约束 singleton_id = 1';

-- 留存冻结：只允许 ACTIVE -> RELEASED 的可审计解除，不提供物理删除路径。
-- 第二个 CHECK 保证解除时间与解除账号同时存在，ACTIVE 时同时为空。
CREATE TABLE retention_hold (
  hold_id                 VARCHAR(64)  NOT NULL COMMENT '冻结标识',
  resource_id             VARCHAR(64)  NOT NULL COMMENT '被冻结资源',
  status                  VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE' COMMENT '冻结状态',
  reason                  VARCHAR(400) NOT NULL COMMENT '冻结原因',
  created_by_account_id   VARCHAR(64)  NULL     COMMENT '创建账号',
  correlation_id          VARCHAR(64)  NULL     COMMENT '关联链路标识',
  created_at              DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  released_at             DATETIME(6)  NULL     COMMENT '解除时间',
  released_by_account_id  VARCHAR(64)  NULL     COMMENT '解除账号',
  release_reason          VARCHAR(400) NULL     COMMENT '解除原因',
  PRIMARY KEY (hold_id),
  KEY idx_retention_hold_resource_status (resource_id, status),
  CONSTRAINT ck_retention_hold_status CHECK (status IN ('ACTIVE', 'RELEASED')),
  CONSTRAINT ck_retention_hold_release CHECK (
    (status = 'ACTIVE' AND released_at IS NULL AND released_by_account_id IS NULL AND release_reason IS NULL)
    OR (
      status = 'RELEASED'
      AND released_at IS NOT NULL
      AND released_by_account_id IS NOT NULL
      AND release_reason IS NOT NULL
      AND CHAR_LENGTH(TRIM(release_reason)) > 0
    )
  ),
  CONSTRAINT fk_retention_hold_resource FOREIGN KEY (resource_id) REFERENCES resource (resource_id),
  CONSTRAINT fk_retention_hold_created_by FOREIGN KEY (created_by_account_id) REFERENCES account (account_id),
  CONSTRAINT fk_retention_hold_released_by FOREIGN KEY (released_by_account_id) REFERENCES account (account_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='留存冻结；以 RELEASED 状态可审计解除，禁止物理删除';

-- 发布投影：内置撤回三元组 withdrawn_at / withdrawn_by_account_id /
-- withdrawal_reason，撤回与未撤回状态由 CHECK 约束保证自洽。
CREATE TABLE release_projection (
  projection_id          VARCHAR(64)  NOT NULL COMMENT '投影标识',
  resource_id            VARCHAR(64)  NOT NULL COMMENT '投影对应的受管资源',
  projection_version     INT          NOT NULL COMMENT '投影版本号',
  release_status         VARCHAR(16)  NOT NULL DEFAULT 'PUBLISHED' COMMENT '投影状态',
  withdrawn_at           DATETIME(6)  NULL     COMMENT '撤回时间',
  withdrawn_by_account_id VARCHAR(64) NULL     COMMENT '撤回账号',
  withdrawal_reason      VARCHAR(400) NULL     COMMENT '撤回原因',
  created_at             DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at             DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (projection_id),
  KEY idx_release_projection_resource_status (resource_id, release_status),
  CONSTRAINT ck_release_projection_version CHECK (projection_version > 0),
  CONSTRAINT ck_release_projection_status CHECK (release_status IN ('PUBLISHED', 'WITHDRAWN')),
  CONSTRAINT ck_release_projection_withdrawal CHECK (
    (release_status = 'PUBLISHED' AND withdrawn_at IS NULL AND withdrawn_by_account_id IS NULL)
    OR (release_status = 'WITHDRAWN' AND withdrawn_at IS NOT NULL AND withdrawn_by_account_id IS NOT NULL)
  ),
  CONSTRAINT fk_release_projection_resource FOREIGN KEY (resource_id) REFERENCES resource (resource_id),
  CONSTRAINT fk_release_projection_withdrawn_by FOREIGN KEY (withdrawn_by_account_id) REFERENCES account (account_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='发布投影；内置撤回三元组';

-- =============================================================================
-- 触发器一：账号离开 ACTIVE 时递增 auth_epoch，使既有会话整体失效
-- =============================================================================
DELIMITER $$
CREATE TRIGGER trg_account_auth_epoch
BEFORE UPDATE ON account
FOR EACH ROW
BEGIN
  IF OLD.status = 'ACTIVE' AND NEW.status <> 'ACTIVE' THEN
    SET NEW.auth_epoch = OLD.auth_epoch + 1;
  END IF;
END$$
DELIMITER ;

-- =============================================================================
-- 触发器二：审计事件防篡改（禁止 UPDATE）
-- =============================================================================
DELIMITER $$
CREATE TRIGGER trg_audit_event_no_update
BEFORE UPDATE ON audit_event
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_event is append-only: UPDATE is forbidden';
END$$
DELIMITER ;

-- =============================================================================
-- 触发器三：审计事件防篡改（禁止 DELETE）
-- =============================================================================
DELIMITER $$
CREATE TRIGGER trg_audit_event_no_delete
BEFORE DELETE ON audit_event
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_event is append-only: DELETE is forbidden';
END$$
DELIMITER ;

-- =============================================================================
-- 触发器四：审计链尾防删除（禁止 DELETE）
-- =============================================================================
DELIMITER $$
CREATE TRIGGER trg_audit_chain_tail_no_delete
BEFORE DELETE ON audit_chain_tail
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_chain_tail is protected: DELETE is forbidden';
END$$
DELIMITER ;

-- =============================================================================
-- 触发器五：留存冻结禁止物理删除（只能通过 RELEASED 状态可审计解除）
-- =============================================================================
DELIMITER $$
CREATE TRIGGER trg_retention_hold_no_delete
BEFORE DELETE ON retention_hold
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'retention_hold cannot be deleted: transition status to RELEASED instead';
END$$
DELIMITER ;
