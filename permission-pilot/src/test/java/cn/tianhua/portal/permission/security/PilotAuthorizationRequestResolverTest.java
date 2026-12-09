package cn.tianhua.portal.permission.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;

/**
 * 授权请求解析器测试：确认 {@code max_age=0} 只由服务端会话标记驱动。
 */
class PilotAuthorizationRequestResolverTest {

    private static ClientRegistrationRepository repository() {
        ClientRegistration registration = ClientRegistration.withRegistrationId("pilot")
                .clientId("permission-pilot")
                .clientSecret("secret")
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri("{baseUrl}/api/v1/auth/callback")
                .authorizationUri("https://idp.example.gov/auth")
                .tokenUri("https://idp.example.gov/token")
                .jwkSetUri("https://idp.example.gov/certs")
                .scope("openid")
                .build();
        return new PilotClientRegistrationRepository(registration);
    }

    private static PilotAuthorizationRequestResolver resolver() {
        return new PilotAuthorizationRequestResolver(
                new DefaultOAuth2AuthorizationRequestResolver(repository(), "/oauth2/authorization"));
    }

    private static MockHttpServletRequest request() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/oauth2/authorization/pilot");
        request.setServletPath("/oauth2/authorization/pilot");
        request.setRequestURI("/oauth2/authorization/pilot");
        return request;
    }

    @Test
    @DisplayName("无标记时不注入 max_age")
    void noMarkerDoesNotInjectMaxAge() {
        MockHttpServletRequest request = request();
        request.addParameter("client_registration_id", "pilot");
        OAuth2AuthorizationRequest resolved = resolver().resolve(request);
        assertThat(resolved).isNotNull();
        assertThat(resolved.getAttributes()).doesNotContainKey("max_age");
    }

    @Test
    @DisplayName("服务端标记存在时注入 max_age=0")
    void markerInjectsMaxAgeZero() {
        MockHttpServletRequest request = request();
        PilotAuthorizationRequestResolver.forceReauthentication(request);
        OAuth2AuthorizationRequest resolved = resolver().resolve(request);
        assertThat(resolved).isNotNull();
        assertThat(resolved.getAttributes()).containsEntry("max_age", "0");
    }

    @Test
    @DisplayName("客户端直接传 max_age 不会生效")
    void clientSuppliedMaxAgeIsIgnored() {
        MockHttpServletRequest request = request();
        request.addParameter("max_age", "0");
        OAuth2AuthorizationRequest resolved = resolver().resolve(request);
        assertThat(resolved).isNotNull();
        // 只有服务端标记能决定是否强制重认证
        assertThat(resolved.getAttributes()).doesNotContainKey("max_age");
    }

    @Test
    @DisplayName("静态策略函数对 null 输入安全")
    void applyPoliciesHandlesNull() {
        assertThat(PilotAuthorizationRequestResolver.applyPolicies(null, request())).isNull();
        MockHttpServletRequest request = request();
        PilotAuthorizationRequestResolver.forceReauthentication(request);
        OAuth2AuthorizationRequest resolved = resolver().resolve(request);
        assertThat(PilotAuthorizationRequestResolver.applyPolicies(resolved, null)).isSameAs(resolved);
    }

    @Test
    @DisplayName("标记在属性里，不落请求参数")
    void markerLivesInRequestAttributes() {
        MockHttpServletRequest request = request();
        PilotAuthorizationRequestResolver.forceReauthentication(request);
        Map<String, Object> attributes = new HashMap<>();
        Object marker = request.getAttribute(PilotAuthorizationRequestResolver.ATTR_FORCE_REAUTH);
        attributes.put("marker", marker);
        assertThat(attributes.get("marker")).isEqualTo(Boolean.TRUE);
        assertThat(request.getParameterMap()).doesNotContainKey("max_age");
    }
}
