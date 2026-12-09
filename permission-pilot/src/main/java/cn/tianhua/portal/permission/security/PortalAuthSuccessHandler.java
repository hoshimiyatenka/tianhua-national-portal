package cn.tianhua.portal.permission.security;

import cn.tianhua.portal.permission.web.ApiException;
import cn.tianhua.portal.permission.web.ErrorCodes;
import cn.tianhua.portal.permission.web.RequestCorrelationFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;

/**
 * 登录成功处理器：强制校验 {@code auth_time}，失败则清空安全上下文。
 *
 * <p>{@code auth_time} 是「用户本人在 IdP 处完成认证的时间」。缺失或晚于
 * {@code now + clockSkewSeconds} 都说明这个断言不可信，必须拒绝——否则 IdP 侧的
 * 长时间免密登录会绕过我们的二次确认窗口。</p>
 *
 * <p>具体会话建立交给 {@link #onAuthenticated} 钩子，避免在处理器里硬编码仓库依赖。</p>
 */
public class PortalAuthSuccessHandler implements AuthenticationSuccessHandler {

    /** 与 {@code PortalSessionService} 保持同一属性名：判断会话是否已建立合法快照。 */
    static final String PORTAL_SESSION_ATTR = "pilot.portal.session";

    private final Clock clock;
    private final int clockSkewSeconds;
    private final AuthenticatedCallback callback;

    public PortalAuthSuccessHandler(Clock clock, int clockSkewSeconds, AuthenticatedCallback callback) {
        this.clock = clock;
        this.clockSkewSeconds = Math.max(0, clockSkewSeconds);
        this.callback = callback;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request, HttpServletResponse response,
            org.springframework.security.core.Authentication authentication) throws IOException {
        OAuth2AuthenticationToken token = (OAuth2AuthenticationToken) authentication;
        try {
            requireTrustworthyAuthTime(token, clock, clockSkewSeconds);
        } catch (AuthenticationException rejected) {
            // 不信任的断言必须连带清掉上下文，避免半登录状态残留在同一请求里
            SecurityContextHolder.clearContext();
            writeEnvelope(response, HttpServletResponse.SC_UNAUTHORIZED, ErrorCodes.AUTHENTICATION_REQUIRED,
                    "Authentication assertions are not trustworthy.");
            return;
        }
        try {
            callback.onAuthenticated(token, request, response);
        } catch (ApiException rejected) {
            // 会话建立失败（账号未开通、上下文不匹配、纪元漂移等）必须收敛成标准错误信封，
            // 不能冒泡成 Filter 层 500。已建立的合法门户会话不能被误杀。
            SecurityContextHolder.clearContext();
            invalidateOnlyIfUnboundSession(request);
            writeEnvelope(response, rejected.status().value(), rejected.code(), rejected.getMessage());
        }
    }

    /**
     * 只在会话里尚无合法门户快照时才销毁它。
     *
     * <p>登录失败或建立失败时，该会话通常只是本次登录尝试的临时载体（存着待绑定上下文与
     * OIDC 状态），销毁是安全的；但如果同一会话此前已经建立了合法快照，就不能连带清掉——
     * 那会把一次失败的新登录变成「顺手把用户既有的登录态踢下线」。</p>
     */
    private void invalidateOnlyIfUnboundSession(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null) {
            return;
        }
        try {
            Object established = session.getAttribute(PORTAL_SESSION_ATTR);
            if (established == null) {
                session.invalidate();
            }
        } catch (IllegalStateException alreadyInvalidated) {
            // 已失效即已达成目的，幂等处理
        }
    }

    /** 统一 JSON 错误信封：走 ApiException 自身的 status/code/message，不额外拼装。 */
    private static void writeEnvelope(HttpServletResponse response, int status, String code, String message)
            throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(jsonEnvelope(code, message));
    }

    /**
     * 校验 {@code auth_time}：必须非空，且不得晚于 now + 允许偏差。
     *
     * @param token 认证结果
     * @param clock 时钟
     * @param clockSkewSeconds 允许偏差
     * @throws AuthenticationException 断言不可信时
     */
    public static void requireTrustworthyAuthTime(
            OAuth2AuthenticationToken token, Clock clock, int clockSkewSeconds) throws AuthenticationException {
        Instant authTime = resolveAuthTime(token);
        if (authTime == null) {
            throw new UntrustedAssertionException("auth_time 缺失");
        }
        Instant limit = Instant.now(clock).plus(Duration.ofSeconds(Math.max(0, clockSkewSeconds)));
        if (authTime.isAfter(limit)) {
            throw new UntrustedAssertionException("auth_time 超出允许偏差");
        }
    }

    /**
     * 从认证结果里取 {@code auth_time}。
     *
     * <p>优先走 {@link OidcUser#getIdToken()} 的强类型读取：Spring Security 默认的
     * OIDC 声明转换器会把 {@code auth_time} 归一成 {@link Instant}，
     * 直接用 {@code getAttributes().get("auth_time")} 会拿到 Instant 而非数字，
     * 旧实现只认 {@code Number}/{@code String}，真实登录会被一律判成「auth_time 缺失」。</p>
     */
    static Instant resolveAuthTime(OAuth2AuthenticationToken token) {
        if (token == null) {
            return null;
        }
        Object principal = token.getPrincipal();
        if (principal instanceof OidcUser oidcUser) {
            try {
                Instant fromToken = oidcUser.getIdToken().getClaimAsInstant("auth_time");
                if (fromToken != null) {
                    return fromToken;
                }
            } catch (RuntimeException malformedClaim) {
                // 声明格式异常时回落到 attributes 路径，交给下面的解析统一判定
            }
        }
        return parseAuthTime(token.getPrincipal().getAttributes().get("auth_time"));
    }

    /**
     * 解析 {@code auth_time} 的多种表示形式。
     *
     * <p>必须首分支处理 {@link Instant}：这是 Spring Security 归一化后的真实形态，
     * 缺了它等于把正常登录全部拒绝。</p>
     */
    static Instant parseAuthTime(Object raw) {
        if (raw instanceof Instant instant) {
            return instant;
        }
        if (raw instanceof Number number) {
            return Instant.ofEpochSecond(number.longValue());
        }
        if (raw instanceof String text && !text.isBlank()) {
            try {
                return Instant.ofEpochSecond(Long.parseLong(text.trim()));
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private static String jsonEnvelope(String code, String message) {
        return "{\"code\":\"" + code + "\",\"message\":\"" + message
                + "\",\"details\":[],\"correlationId\":\"" + RequestCorrelationFilter.currentOrGenerate() + "\"}";
    }

    /** 登录成功且断言可信后的回调。 */
    @FunctionalInterface
    public interface AuthenticatedCallback {
        void onAuthenticated(OAuth2AuthenticationToken token, HttpServletRequest request, HttpServletResponse response)
                throws IOException;
    }

    /** 断言不可信：继承 {@link AuthenticationException} 以便统一走失败分支。 */
    public static class UntrustedAssertionException extends AuthenticationException {
        public UntrustedAssertionException(String message) {
            super(message);
        }
    }

    /** 便于测试断言「没有把 IdP 原文写进响应」。 */
    public static Map<String, String> envelope(String code, String message) {
        return Map.of("code", code, "message", message);
    }
}
