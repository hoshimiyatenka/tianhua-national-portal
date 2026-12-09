package cn.tianhua.portal.permission.session;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 门户会话快照：一次成功登录后绑定到服务端会话的最小事实集。
 *
 * <p>字段与 V1__schema.sql 严格对齐：{@code accountId}/{@code personId} 来自 {@code account}
 * 的组合唯一键，{@code contextId} 来自 {@code access_context}，{@code authEpoch} 来自
 * {@code account.auth_epoch}。</p>
 *
 * <p>实现 {@link Serializable} 是硬要求：Spring Session JDBC 用 Java 序列化把会话属性
 * 写进 {@code SPRING_SESSION_ATTRIBUTES.ATTRIBUTE_BYTES}。</p>
 *
 * @param accountId 账号标识
 * @param personId 自然人标识
 * @param contextId 访问上下文标识
 * @param authEpoch 认证纪元，用于检测会话是否已因账号状态变化而失效
 * @param authenticatedAt 登录建立时间
 */
public record PortalSessionSnapshot(
        String accountId,
        String personId,
        String contextId,
        long authEpoch,
        LocalDateTime authenticatedAt
) implements Serializable {

    private static final long serialVersionUID = 1L;

    public PortalSessionSnapshot {
        if (accountId == null || accountId.isBlank()) {
            throw new IllegalArgumentException("accountId 不能为空");
        }
        if (personId == null || personId.isBlank()) {
            throw new IllegalArgumentException("personId 不能为空");
        }
    }
}
