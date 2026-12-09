package cn.tianhua.portal.permission.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.web.csrf.CsrfToken;

/**
 * CSRF 双提交 Cookie 测试：Secure 标志必须来自配置，而不是 {@code request.isSecure()}。
 *
 * <p>背景：应用部署在 TLS 终止的反向代理之后时，应用收到的是 http，
 * {@code request.isSecure()} 恒为 false。若照抄它，正式环境的 CSRF Cookie 会丢 Secure。
 * 用户给的 {@code MockHttpServletRequest} 默认就是非 secure，正好复现这一场景。</p>
 */
class PilotCsrfTokenRepositoryTest {

    private static PilotCsrfTokenRepository repository(boolean cookieSecure) {
        return new PilotCsrfTokenRepository(() -> "fixed-token-value", cookieSecure);
    }

    @Test
    @DisplayName("cookieSecure=true 时即使在 HTTP 请求上也带 Secure")
    void secureFlagFromConfigOnPlainHttp() {
        PilotCsrfTokenRepository repo = repository(true);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/health");
        // 关键：请求本身不是 secure（模拟 TLS 终止代理后的应用视角）
        request.setSecure(false);
        MockHttpServletResponse response = new MockHttpServletResponse();

        repo.saveToken(repo.generateToken(request), request, response);

        String cookie = response.getHeader("Set-Cookie");
        assertThat(cookie).contains("pilot_csrf");
        assertThat(cookie).contains("Secure");
        assertThat(cookie).doesNotContain("HttpOnly");
    }

    @Test
    @DisplayName("cookieSecure=false 时不带 Secure")
    void noSecureFlagWhenDisabled() {
        PilotCsrfTokenRepository repo = repository(false);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/health");
        request.setSecure(false);
        MockHttpServletResponse response = new MockHttpServletResponse();

        repo.saveToken(repo.generateToken(request), request, response);

        String cookie = response.getHeader("Set-Cookie");
        assertThat(cookie).contains("pilot_csrf");
        assertThat(cookie).doesNotContain("Secure");
    }

    @Test
    @DisplayName("Secure 标志不受请求协议影响")
    void secureFlagIgnoresRequestProtocol() {
        // 即使请求是 secure，cookieSecure=false 也不该被请求协议抬高
        PilotCsrfTokenRepository repo = repository(false);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/health");
        request.setSecure(true);
        MockHttpServletResponse response = new MockHttpServletResponse();

        repo.saveToken(repo.generateToken(request), request, response);

        assertThat(response.getHeader("Set-Cookie")).doesNotContain("Secure");
    }

    @Test
    @DisplayName("清除令牌时下发 Max-Age=0")
    void clearingTokenExpiresCookie() {
        PilotCsrfTokenRepository repo = repository(true);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/health");
        MockHttpServletResponse response = new MockHttpServletResponse();

        repo.saveToken(null, request, response);

        String cookie = response.getHeader("Set-Cookie");
        assertThat(cookie).contains("Max-Age=0");
    }

    @Test
    @DisplayName("Cookie 可读（非 HttpOnly），前端才能回填请求头")
    void cookieIsReadable() {
        PilotCsrfTokenRepository repo = repository(true);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/health");
        MockHttpServletResponse response = new MockHttpServletResponse();
        repo.saveToken(repo.generateToken(request), request, response);

        assertThat(response.getHeader("Set-Cookie")).doesNotContain("HttpOnly");
    }

    @Test
    @DisplayName("已存在 Cookie 时 loadToken 复用之")
    void loadTokenReusesExistingCookie() {
        PilotCsrfTokenRepository repo = repository(true);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/health");
        request.setCookies(new jakarta.servlet.http.Cookie(PilotCsrfTokenRepository.COOKIE_NAME, "existing"));

        CsrfToken token = repo.loadToken(request);
        assertThat(token).isNotNull();
        assertThat(token.getToken()).isEqualTo("existing");
        assertThat(token.getHeaderName()).isEqualTo(PilotCsrfTokenRepository.HEADER_NAME);
    }

    @Test
    @DisplayName("Cookie 缺失时 loadToken 返回 null，交给 CsrfFilter 生成并下发")
    void loadTokenReturnsNullWhenAbsent() {
        PilotCsrfTokenRepository repo = repository(true);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/health");
        // 返回 null 才会触发 generateToken + saveToken 真正写 Cookie
        assertThat(repo.loadToken(request)).isNull();
    }
}
