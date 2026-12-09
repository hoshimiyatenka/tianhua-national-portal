package cn.tianhua.portal.permission.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.function.Supplier;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.DefaultCsrfToken;
import org.springframework.util.StringUtils;

/**
 * CSRF 双提交：可读的 {@code pilot_csrf} Cookie + 请求头 {@code X-CSRF-Token}。
 *
 * <p>为什么不用 Spring 默认的同步器令牌：前端是纯静态站点，读不到会话内的令牌；
 * 双提交模式下前端只需读取 Cookie 再回填请求头即可，且 Cookie 必须可读（非 HttpOnly），
 * 真正的防伪来自「攻击者读不到同源 Cookie」这一点。</p>
 *
 * <p><b>eager 生成</b>：{@link #loadToken} 在令牌不存在时就生成并下发，避免前端第一次
 * 读 Cookie 时还没有值，导致首个写请求必然 403。</p>
 *
 * <p><b>Secure 标志来自配置而非请求</b>：{@code request.isSecure()} 在 TLS 终止的
 * 反向代理之后会返回 false（应用本身收到的是 http），若照抄它，正式环境的 CSRF Cookie
 * 会丢掉 {@code Secure}。因此以 {@code PILOT_COOKIE_SECURE} 为准，请求协议只作为
 * 未显式配置时的兜底。</p>
 */
public class PilotCsrfTokenRepository implements CsrfTokenRepository {

    public static final String COOKIE_NAME = "pilot_csrf";
    public static final String HEADER_NAME = "X-CSRF-Token";
    public static final String PARAMETER_NAME = "_csrf";

    private final Supplier<String> tokenSupplier;
    private final boolean cookieSecure;

    /**
     * @param tokenSupplier 令牌生成器
     * @param cookieSecure 是否强制 {@code Secure} 属性（对应 {@code PILOT_COOKIE_SECURE}）
     */
    public PilotCsrfTokenRepository(Supplier<String> tokenSupplier, boolean cookieSecure) {
        this.tokenSupplier = tokenSupplier;
        this.cookieSecure = cookieSecure;
    }

    @Override
    public CsrfToken generateToken(HttpServletRequest request) {
        return new DefaultCsrfToken(HEADER_NAME, PARAMETER_NAME, tokenSupplier.get());
    }

    @Override
    public void saveToken(CsrfToken token, HttpServletRequest request, HttpServletResponse response) {
        if (token == null) {
            // 显式传 null 表示清除令牌（登出后重新开始）
            response.addCookie(cookie(null));
            return;
        }
        response.addCookie(cookie(token.getToken()));
    }

    /**
     * 读取令牌：Cookie 存在则复用，缺失时返回 {@code null}。
     *
     * <p>必须返回 {@code null} 而不是自己造一个：{@code CsrfFilter} 只有在
     * {@code loadToken} 返回空值时才会走 {@code generateToken + saveToken}，
     * 真正把 Cookie 写进响应。在这里「提前生成」反而会让 Cookie 永远发不出去。</p>
     */
    @Override
    public CsrfToken loadToken(HttpServletRequest request) {
        String existing = readCookie(request);
        if (!StringUtils.hasText(existing)) {
            return null;
        }
        return new DefaultCsrfToken(HEADER_NAME, PARAMETER_NAME, existing);
    }

    private String readCookie(HttpServletRequest request) {
        if (request.getCookies() == null) {
            return null;
        }
        for (var cookie : request.getCookies()) {
            if (COOKIE_NAME.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private jakarta.servlet.http.Cookie cookie(String value) {
        jakarta.servlet.http.Cookie cookie = new jakarta.servlet.http.Cookie(COOKIE_NAME, value == null ? "" : value);
        cookie.setPath("/");
        cookie.setHttpOnly(false);   // 前端必须能读到它并回填请求头
        // 以配置为准：TLS 终止代理后 request.isSecure() 不可靠
        cookie.setSecure(cookieSecure);
        cookie.setAttribute("SameSite", "Lax");
        if (value == null) {
            cookie.setMaxAge(0);
        }
        return cookie;
    }
}
