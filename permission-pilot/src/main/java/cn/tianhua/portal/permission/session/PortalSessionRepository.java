package cn.tianhua.portal.permission.session;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * 账号与控制上下文仓库：只读三条热路径 SQL，写路径留给下一阶段的业务模块。
 *
 * <p>列名严格取自 V1__schema.sql，不做任何「猜列名」的兜底：宁可启动期就报错，
 * 也不要让一个拼错的列在生产环境静默通过。</p>
 */
public class PortalSessionRepository {

    private static final String SQL_ACCOUNT =
            "SELECT account_id, person_id, status, auth_epoch FROM account WHERE account_id = ?";

    private static final String SQL_CONTEXT =
            "SELECT context_id, account_id, person_id, status, valid_from, valid_to "
                    + "FROM access_context WHERE context_id = ?";

    private final JdbcTemplate jdbcTemplate;

    public PortalSessionRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * 读取账号主记录。
     *
     * @param accountId 账号标识
     * @return 账号行；不存在时为空
     */
    public Optional<AccountRow> findAccount(String accountId) {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(SQL_ACCOUNT, accountId);
            if (rows.isEmpty()) {
                return Optional.empty();
            }
            Map<String, Object> row = rows.get(0);
            return Optional.of(new AccountRow(
                    asString(row.get("account_id")),
                    asString(row.get("person_id")),
                    asString(row.get("status")),
                    asLong(row.get("auth_epoch"))));
        } catch (EmptyResultDataAccessException none) {
            return Optional.empty();
        }
    }

    /**
     * 读取访问上下文。
     *
     * @param contextId 上下文标识
     * @return 上下文行；不存在时为空
     */
    public Optional<ContextRow> findContext(String contextId) {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(SQL_CONTEXT, contextId);
            if (rows.isEmpty()) {
                return Optional.empty();
            }
            Map<String, Object> row = rows.get(0);
            return Optional.of(new ContextRow(
                    asString(row.get("context_id")),
                    asString(row.get("account_id")),
                    asString(row.get("person_id")),
                    asString(row.get("status")),
                    asDateTime(row.get("valid_from")),
                    asDateTime(row.get("valid_to"))));
        } catch (EmptyResultDataAccessException none) {
            return Optional.empty();
        }
    }

    private static String asString(Object value) {
        return value == null ? null : value.toString();
    }

    private static long asLong(Object value) {
        if (value == null) {
            return 0L;
        }
        if (value instanceof Number number) {
            return number.longValue();
        }
        return Long.parseLong(value.toString());
    }

    private static LocalDateTime asDateTime(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof LocalDateTime dateTime) {
            return dateTime;
        }
        if (value instanceof java.sql.Timestamp timestamp) {
            return timestamp.toLocalDateTime();
        }
        return null;
    }

    /** account 行投影。 */
    public record AccountRow(String accountId, String personId, String status, long authEpoch) {
    }

    /** access_context 行投影。 */
    public record ContextRow(
            String contextId,
            String accountId,
            String personId,
            String status,
            LocalDateTime validFrom,
            LocalDateTime validTo) {
    }
}
