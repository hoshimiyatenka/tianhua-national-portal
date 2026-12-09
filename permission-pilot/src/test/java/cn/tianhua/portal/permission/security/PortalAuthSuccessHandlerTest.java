package cn.tianhua.portal.permission.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import cn.tianhua.portal.permission.web.ApiException;
import cn.tianhua.portal.permission.web.ErrorCodes;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;

/**
 * 登录成功处理器测试：覆盖 auth_time 的各种真实形态，以及回调失败的错误信封。
 *
 * <p>重点是 {@code Instant}：Spring Security 默认的 OIDC 声明转换器会把
 * {@code auth_time} 归一成 {@link Instant}，旧实现只认 Number/String，
 * 会把正常登录一律判成「auth_time 缺失」。</p>
 */
class PortalAuthSuccessHandlerTest {

    private static final Clock FIXED =
            Clock.fixed(Instant.parse("2026-12-09T00:00:00Z"), ZoneOffset.UTC);

    private static ClientRegistration registration() {
        return ClientRegistration.withRegistrationId("pilot")
                .clientId("permission-pilot")
                .clientSecret("secret")
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri("https://pilot.example.gov/login/oauth2/code/pilot")
                .authorizationUri("https://idp.example.gov/auth")
                .tokenUri("https://idp.example.gov/token")
                .jwkSetUri("https://idp.example.gov/certs")
                .scope("openid")
                .build();
    }

    /** 构造一个把 auth_time 放在 attributes 里的 OAuth2User token。 */
    private static OAuth2AuthenticationToken tokenWithAuthTime(Object authTime) {
        Map<String, Object> attributes = new HashMap<>();
        if (authTime != null) {
            attributes.put("auth_time", authTime);
        }
        attributes.put("sub", "A-001");
        OAuth2User user = new DefaultOAuth2User(List.of(), attributes, "sub");
        return new OAuth2AuthenticationToken(user, List.of(),
                registration().getRegistrationId());
    }

    /** 构造 OidcUser（IdToken 里带 auth_time）。 */
    private static OAuth2AuthenticationToken oidcTokenWithIdTokenAuthTime(Instant authTime) {
        OAuth2AccessToken accessToken = new OAuth2AccessToken(
                OAuth2AccessToken.TokenType.BEARER, "access-token", Instant.now(FIXED),
                Instant.now(FIXED).plusSeconds(600));
        OidcIdToken idToken = OidcIdToken.withTokenValue("id-token")
                .claim("sub", "A-001")
                .claim("auth_time", authTime)
                .issuedAt(Instant.now(FIXED))
                .expiresAt(Instant.now(FIXED).plusSeconds(600))
                .build();
        OidcUser oidcUser = new DefaultOidcUser(List.of(), idToken, "sub");
        return new OAuth2AuthenticationToken(oidcUser, List.of(),
                registration().getRegistrationId());
    }

    @Nested
    @DisplayName("auth_time 解析（修复 1）")
    class AuthTimeParsing {

        @Test
        @DisplayName("Instant 类型的新鲜值放行")
        void freshInstantIsAccepted() {
            // 关键回归：Spring 归一化后就是 Instant，旧实现会把它当「缺失」
            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(Instant.now(FIXED).minusSeconds(1));
            PortalAuthSuccessHandler.requireTrustworthyAuthTime(token, FIXED, 30);
        }

        @Test
        @DisplayName("Instant 类型的未来超偏移值被拒绝")
        void futureInstantBeyondSkewIsRejected() {
            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(Instant.now(FIXED).plusSeconds(120));
            assertThatThrownBy(() ->
                    PortalAuthSuccessHandler.requireTrustworthyAuthTime(token, FIXED, 30))
                    .isInstanceOf(PortalAuthSuccessHandler.UntrustedAssertionException.class)
                    .hasMessageContaining("超出允许偏差");
        }

        @Test
        @DisplayName("Instant 在允许偏差内仍放行")
        void instantWithinSkewIsAccepted() {
            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(Instant.now(FIXED).plusSeconds(20));
            PortalAuthSuccessHandler.requireTrustworthyAuthTime(token, FIXED, 30);
        }

        @Test
        @DisplayName("Epoch 秒（Number）仍兼容")
        void epochNumberIsAccepted() {
            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(Instant.now(FIXED).minusSeconds(5).getEpochSecond());
            PortalAuthSuccessHandler.requireTrustworthyAuthTime(token, FIXED, 30);
        }

        @Test
        @DisplayName("Epoch 秒字符串仍兼容")
        void epochStringIsAccepted() {
            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(String.valueOf(Instant.now(FIXED).getEpochSecond()));
            PortalAuthSuccessHandler.requireTrustworthyAuthTime(token, FIXED, 30);
        }

        @Test
        @DisplayName("缺失时拒绝")
        void missingIsRejected() {
            OAuth2AuthenticationToken token = tokenWithAuthTime(null);
            assertThatThrownBy(() ->
                    PortalAuthSuccessHandler.requireTrustworthyAuthTime(token, FIXED, 30))
                    .isInstanceOf(PortalAuthSuccessHandler.UntrustedAssertionException.class)
                    .hasMessageContaining("auth_time 缺失");
        }

        @Test
        @DisplayName("OidcUser 优先从 IdToken 读取 auth_time")
        void oidcUserReadsFromIdToken() {
            OAuth2AuthenticationToken token =
                    oidcTokenWithIdTokenAuthTime(Instant.now(FIXED).minusSeconds(2));
            assertThat(PortalAuthSuccessHandler.resolveAuthTime(token))
                    .isEqualTo(Instant.now(FIXED).minusSeconds(2));
            PortalAuthSuccessHandler.requireTrustworthyAuthTime(token, FIXED, 30);
        }

        @Test
        @DisplayName("parseAuthTime 直接识别 Instant")
        void parseAuthTimeHandlesInstant() {
            Instant value = Instant.parse("2026-12-08T23:59:00Z");
            assertThat(PortalAuthSuccessHandler.parseAuthTime(value)).isEqualTo(value);
        }

        @Test
        @DisplayName("无法解析的形态返回 null")
        void unparseableReturnsNull() {
            assertThat(PortalAuthSuccessHandler.parseAuthTime(null)).isNull();
            assertThat(PortalAuthSuccessHandler.parseAuthTime("not-a-time")).isNull();
            assertThat(PortalAuthSuccessHandler.parseAuthTime(new Object())).isNull();
        }
    }

    @Nested
    @DisplayName("回调失败的错误信封（修复 3）")
    class CallbackFailure {

        @Test
        @DisplayName("auth_time 不可信时返回 401 并清空上下文")
        void untrustedAssertionReturns401() throws Exception {
            SecurityContextHolder.getContext().setAuthentication(
                    new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                            "someone", "n/a", List.of()));
            PortalAuthSuccessHandler handler = new PortalAuthSuccessHandler(
                    FIXED, 30, (token, request, response) -> { });

            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(Instant.now(FIXED).plusSeconds(999));
            MockHttpServletResponse response = new MockHttpServletResponse();
            handler.onAuthenticationSuccess(new MockHttpServletRequest(), response, token);

            assertThat(response.getStatus()).isEqualTo(401);
            assertThat(response.getContentAsString()).contains("\"code\":\"AUTHENTICATION_REQUIRED\"");
            assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        }

        @Test
        @DisplayName("establish 抛 ApiException 时收敛成对应 401 信封并清空上下文")
        void establishFailureIsEnveloped() throws Exception {
            SecurityContextHolder.getContext().setAuthentication(
                    new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                            "someone", "n/a", List.of()));
            PortalAuthSuccessHandler handler = new PortalAuthSuccessHandler(
                    FIXED, 30, (token, request, response) -> {
                        throw new ApiException(org.springframework.http.HttpStatus.UNAUTHORIZED,
                                ErrorCodes.AUTHENTICATION_REQUIRED, "Account is not provisioned.");
                    });

            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(Instant.now(FIXED).minusSeconds(1));
            MockHttpServletRequest request = new MockHttpServletRequest();
            MockHttpSession session = new MockHttpSession();
            request.setSession(session);
            MockHttpServletResponse response = new MockHttpServletResponse();

            handler.onAuthenticationSuccess(request, response, token);

            assertThat(response.getStatus()).isEqualTo(401);
            String body = response.getContentAsString();
            assertThat(body).contains("\"code\":\"AUTHENTICATION_REQUIRED\"");
            assertThat(body).contains("Account is not provisioned.");
            assertThat(body).contains("correlationId");
            assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
            // 未建立快照的临时会话应被销毁
            assertThat(session.isInvalid()).isTrue();
        }

        @Test
        @DisplayName("establish 抛 403 时返回 403 信封")
        void establishedFailureUsesForbiddenStatus() throws Exception {
            PortalAuthSuccessHandler handler = new PortalAuthSuccessHandler(
                    FIXED, 30, (token, request, response) -> {
                        throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN,
                                ErrorCodes.CONTEXT_NOT_PERMITTED, "Access context is not available.");
                    });
            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(Instant.now(FIXED).minusSeconds(1));
            MockHttpServletRequest request = new MockHttpServletRequest();
            request.setSession(new MockHttpSession());
            MockHttpServletResponse response = new MockHttpServletResponse();

            handler.onAuthenticationSuccess(request, response, token);

            assertThat(response.getStatus()).isEqualTo(403);
            assertThat(response.getContentAsString())
                    .contains("\"code\":\"CONTEXT_NOT_PERMITTED\"")
                    .contains("Access context is not available.");
        }

        @Test
        @DisplayName("失败时不得误杀已建立的合法会话")
        void doesNotInvalidateEstablishedSession() throws Exception {
            PortalAuthSuccessHandler handler = new PortalAuthSuccessHandler(
                    FIXED, 30, (token, request, response) -> {
                        throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN,
                                ErrorCodes.ACCOUNT_NOT_ACTIVE, "Account is not active.");
                    });
            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(Instant.now(FIXED).minusSeconds(1));
            MockHttpServletRequest request = new MockHttpServletRequest();
            MockHttpSession session = new MockHttpSession();
            // 会话里已有合法门户快照：这是「已登录用户又触发了一次失败登录」
            session.setAttribute("pilot.portal.session", "existing-snapshot");
            request.setSession(session);
            MockHttpServletResponse response = new MockHttpServletResponse();

            handler.onAuthenticationSuccess(request, response, token);

            assertThat(response.getStatus()).isEqualTo(403);
            assertThat(session.isInvalid()).isFalse();
            assertThat(session.getAttribute("pilot.portal.session")).isNotNull();
        }

        @Test
        @DisplayName("成功路径仍正常回调")
        void successInvokesCallback() throws Exception {
            boolean[] called = {false};
            PortalAuthSuccessHandler handler = new PortalAuthSuccessHandler(
                    FIXED, 30, (token, request, response) -> {
                        called[0] = true;
                        response.setStatus(302);
                    });
            OAuth2AuthenticationToken token =
                    tokenWithAuthTime(Instant.now(FIXED).minusSeconds(1));
            MockHttpServletResponse response = new MockHttpServletResponse();
            handler.onAuthenticationSuccess(new MockHttpServletRequest(), response, token);
            assertThat(called[0]).isTrue();
            assertThat(response.getStatus()).isEqualTo(302);
        }
    }

    @Test
    @DisplayName("未认证异常的失败信封保持通用文案")
    void failureEnvelopeIsGeneric() {
        assertThat(PortalAuthSuccessHandler.envelope(ErrorCodes.AUTHENTICATION_REQUIRED, "x"))
                .containsEntry("code", ErrorCodes.AUTHENTICATION_REQUIRED);
    }
}
