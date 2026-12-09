package cn.tianhua.portal.permission.session;

import cn.tianhua.portal.permission.web.ApiException;
import cn.tianhua.portal.permission.web.ErrorCodes;
import jakarta.servlet.http.HttpSession;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.http.HttpStatus;

/**
 * 门户会话服务：登录态建立、上下文绑定、每请求复核。
 *
 * <p>三条硬规则：</p>
 * <ol>
 *   <li>每次请求都回查 {@code account.status}，账号一旦离开 {@code ACTIVE} 立即失权；</li>
 *   <li>每次请求都比对 {@code account.auth_epoch}，漂移即判定会话失效（触发器会推进该值）；</li>
 *   <li>已登录会话不允许静默换号：OIDC 返回的 subject 与本会话绑定账号不一致时直接拒绝。</li>
 * </ol>
 *
 * <p>会话属性名固定，避免与其他组件抢用同名键。</p>
 */
public class PortalSessionService {

    public static final String ATTR_SESSION = "pilot.portal.session";
    public static final String ATTR_REAUTH_MARKER = "pilot.portal.reauth-marker";
    public static final String ACCOUNT_ACTIVE = "ACTIVE";
    public static final String CONTEXT_ACTIVE = "ACTIVE";

    private final PortalSessionRepository repository;
    private final Clock clock;

    public PortalSessionService(PortalSessionRepository repository) {
        this(repository, Clock.systemDefaultZone());
    }

    public PortalSessionService(PortalSessionRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    /**
     * 建立登录态：校验账号与上下文后写入会话快照。
     *
     * @param session 服务端会话
     * @param accountId OIDC subject 解析出的账号
     * @param personId OIDC 声明的自然人
     * @param contextId 目标访问上下文
     * @return 写入的快照
     */
    public PortalSessionSnapshot establish(HttpSession session, String accountId, String personId, String contextId) {
        Optional<PortalSessionSnapshot> existing = read(session);
        if (existing.isPresent() && !existing.get().accountId().equals(accountId)) {
            // 换号必须显式退出后重新登录，不允许在同一会话里静默切换身份
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    ErrorCodes.AUTHENTICATION_REQUIRED,
                    "Session is already bound to another account; sign out first.");
        }
        PortalSessionRepository.AccountRow account = repository.findAccount(accountId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED, ErrorCodes.AUTHENTICATION_REQUIRED, "Account is not provisioned."));
        if (!ACCOUNT_ACTIVE.equals(account.status())) {
            throw new ApiException(HttpStatus.FORBIDDEN, ErrorCodes.ACCOUNT_NOT_ACTIVE, "Account is not active.");
        }
        if (!account.personId().equals(personId)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN, ErrorCodes.ACCESS_DENIED, "Account is not bound to the presented person.");
        }
        if (contextId == null || contextId.isBlank()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, ErrorCodes.CONTEXT_NOT_PERMITTED, "Access context is required.");
        }
        PortalSessionRepository.ContextRow context = repository.findContext(contextId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.FORBIDDEN, ErrorCodes.CONTEXT_NOT_PERMITTED, "Access context is not available."));
        if (!CONTEXT_ACTIVE.equals(context.status())) {
            throw new ApiException(HttpStatus.FORBIDDEN, ErrorCodes.CONTEXT_NOT_PERMITTED, "Access context is not active.");
        }
        if (!context.accountId().equals(account.accountId()) || !context.personId().equals(account.personId())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN, ErrorCodes.CONTEXT_NOT_PERMITTED, "Access context belongs to another account.");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        if (context.validTo() != null && now.isAfter(context.validTo())) {
            throw new ApiException(HttpStatus.FORBIDDEN, ErrorCodes.CONTEXT_NOT_PERMITTED, "Access context has expired.");
        }

        PortalSessionSnapshot snapshot = new PortalSessionSnapshot(
                account.accountId(), account.personId(), context.contextId(), account.authEpoch(), now);
        write(session, snapshot);
        return snapshot;
    }

    /**
     * 每请求复核：读取快照，回查账号状态、auth_epoch，以及绑定的访问上下文。
     *
     * <p>上下文的复核不能省：授权成立的前提是「这个账号在当前上下文内可用」。
     * 上下文被停用、关闭、过期，或归属被改动后，旧会话必须立即失去访问权，
     * 而不是等到下次登录才发现。</p>
     *
     * @param session 当前会话（可为空）
     * @return 复核通过的快照
     * @throws ApiException 未登录、账号失效、纪元漂移或上下文不再可用
     */
    public PortalSessionSnapshot require(HttpSession session) {
        PortalSessionSnapshot snapshot = read(session)
                .orElseThrow(ApiException::authenticationRequired);
        PortalSessionRepository.AccountRow account = repository.findAccount(snapshot.accountId())
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED, ErrorCodes.AUTHENTICATION_REQUIRED, "Account is not provisioned."));
        if (!ACCOUNT_ACTIVE.equals(account.status())) {
            invalidate(session);
            throw new ApiException(HttpStatus.FORBIDDEN, ErrorCodes.ACCOUNT_NOT_ACTIVE, "Account is not active.");
        }
        if (account.authEpoch() != snapshot.authEpoch()) {
            // 纪元漂移意味着账号状态曾发生变更（触发器推进了 auth_epoch），旧会话整体作废
            invalidate(session);
            throw new ApiException(HttpStatus.FORBIDDEN, ErrorCodes.AUTH_EPOCH_STALE, "Session epoch is stale.");
        }
        requireUsableContext(session, snapshot);
        return snapshot;
    }

    /**
     * 复核快照绑定的访问上下文是否仍然可用。
     *
     * @param session 会话
     * @param snapshot 已建立的会话快照
     * @throws ApiException 上下文缺失、非 ACTIVE、归属不符或已过期
     */
    private void requireUsableContext(HttpSession session, PortalSessionSnapshot snapshot) {
        String contextId = snapshot.contextId();
        if (contextId == null || contextId.isBlank()) {
            invalidate(session);
            throw new ApiException(
                    HttpStatus.FORBIDDEN, ErrorCodes.CONTEXT_NOT_PERMITTED, "Access context is no longer bound.");
        }
        PortalSessionRepository.ContextRow context = repository.findContext(contextId).orElse(null);
        if (context == null
                || !CONTEXT_ACTIVE.equals(context.status())
                || !snapshot.accountId().equals(context.accountId())
                || !snapshot.personId().equals(context.personId())) {
            invalidate(session);
            throw new ApiException(
                    HttpStatus.FORBIDDEN, ErrorCodes.CONTEXT_NOT_PERMITTED, "Access context is not available.");
        }
        if (context.validTo() != null && LocalDateTime.now(clock).isAfter(context.validTo())) {
            invalidate(session);
            throw new ApiException(
                    HttpStatus.FORBIDDEN, ErrorCodes.CONTEXT_NOT_PERMITTED, "Access context has expired.");
        }
    }

    /**
     * 读取会话快照，不做任何回查。
     *
     * @param session 会话
     * @return 快照
     */
    public Optional<PortalSessionSnapshot> read(HttpSession session) {
        if (session == null) {
            return Optional.empty();
        }
        Object raw = safeAttribute(session, ATTR_SESSION);
        return raw instanceof PortalSessionSnapshot snapshot ? Optional.of(snapshot) : Optional.empty();
    }

    /**
     * 写入快照。
     *
     * @param session 会话
     * @param snapshot 快照
     */
    public void write(HttpSession session, PortalSessionSnapshot snapshot) {
        if (session == null) {
            throw new IllegalArgumentException("session 不能为空");
        }
        session.setAttribute(ATTR_SESSION, snapshot);
    }

    /** 使当前会话失效（销毁服务端会话，Spring Session 会同步删除 JDBC 行）。 */
    public void invalidate(HttpSession session) {
        if (session == null) {
            return;
        }
        session.removeAttribute(ATTR_SESSION);
        try {
            session.invalidate();
        } catch (IllegalStateException alreadyInvalidated) {
            // 已失效的会话再销毁是幂等场景，不当作错误
        }
    }

    /**
     * 二次确认标记：{@code AuthStartController} 写入，回调时消费。
     *
     * @param session 会话
     */
    public void markReauth(HttpSession session) {
        if (session == null) {
            throw new IllegalArgumentException("session 不能为空");
        }
        session.setAttribute(ATTR_REAUTH_MARKER, LocalDateTime.now(clock).toString());
    }

    /**
     * 消费二次确认标记：存在即返回 true 并清除。
     *
     * @param session 会话
     * @return 是否处于二次确认流程
     */
    public boolean consumeReauth(HttpSession session) {
        if (session == null) {
            return false;
        }
        Object marker = safeAttribute(session, ATTR_REAUTH_MARKER);
        if (marker == null) {
            return false;
        }
        session.removeAttribute(ATTR_REAUTH_MARKER);
        return true;
    }

    /** 会话属性读取：会话恰好在此刻失效时按「无快照」处理。 */
    private static Object safeAttribute(HttpSession session, String name) {
        try {
            return session.getAttribute(name);
        } catch (IllegalStateException invalidated) {
            return null;
        }
    }
}
