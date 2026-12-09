package cn.tianhua.portal.permission.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletResponse;

/**
 * 登录失败处理器测试：401 JSON、无 IdP 原文、清空上下文。
 */
class PortalAuthFailureHandlerTest {

    @Test
    @DisplayName("返回 401 与统一信封")
    void writesUnauthorizedEnvelope() throws Exception {
        PortalAuthFailureHandler handler = new PortalAuthFailureHandler();
        MockHttpServletResponse response = new MockHttpServletResponse();
        org.springframework.security.authentication.BadCredentialsException failure =
                new org.springframework.security.authentication.BadCredentialsException("idp said: secret detail");

        handler.onAuthenticationFailure(
                new org.springframework.mock.web.MockHttpServletRequest("GET", "/login"),
                response, failure);

        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getContentType()).contains("application/json");
        String body = response.getContentAsString();
        assertThat(body).contains("\"code\":\"AUTHENTICATION_REQUIRED\"");
        assertThat(body).contains("\"message\":\"Authentication could not be completed.\"");
        assertThat(body).contains("correlationId");
    }

    @Test
    @DisplayName("绝不回显 IdP 的 error_description")
    void neverLeaksIdpDescription() throws Exception {
        PortalAuthFailureHandler handler = new PortalAuthFailureHandler();
        MockHttpServletResponse response = new MockHttpServletResponse();
        var failure = new org.springframework.security.oauth2.core.OAuth2AuthenticationException(
                new org.springframework.security.oauth2.core.OAuth2Error(
                        "invalid_grant", "user secret password wrong at realm internal-42", null),
                "internal detail should not be exposed");

        handler.onAuthenticationFailure(
                new org.springframework.mock.web.MockHttpServletRequest("GET", "/login"),
                response, failure);

        String body = response.getContentAsString();
        assertThat(body).doesNotContain("internal-42");
        assertThat(body).doesNotContain("user secret password");
        assertThat(body).doesNotContain("internal detail should not be exposed");
        assertThat(response.getStatus()).isEqualTo(401);
    }

    @Test
    @DisplayName("失败时清空安全上下文")
    void clearsSecurityContext() throws Exception {
        org.springframework.security.core.context.SecurityContextHolder.getContext()
                .setAuthentication(new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                        "someone", "n/a", java.util.List.of()));
        PortalAuthFailureHandler handler = new PortalAuthFailureHandler();
        MockHttpServletResponse response = new MockHttpServletResponse();
        handler.onAuthenticationFailure(
                new org.springframework.mock.web.MockHttpServletRequest("GET", "/login"),
                response, new org.springframework.security.authentication.AuthenticationServiceException("boom"));

        assertThat(org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication())
                .isNull();
    }

    @Test
    @DisplayName("静态信封文案固定")
    void envelopeBodyIsStable() {
        String body = PortalAuthFailureHandler.envelopeBody();
        assertThat(body).startsWith("{\"code\":\"AUTHENTICATION_REQUIRED\"");
        assertThat(body).endsWith("}");
    }
}
