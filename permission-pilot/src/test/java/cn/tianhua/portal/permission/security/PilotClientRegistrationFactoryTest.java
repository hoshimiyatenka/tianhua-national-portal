package cn.tianhua.portal.permission.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.AuthorizationGrantType;

/**
 * 客户端注册装配测试：不联网的路径全部走显式端点。
 */
class PilotClientRegistrationFactoryTest {

    private static PilotClientRegistrationFactory.EndpointOverrides overrides(
            boolean discovery, String authUri, String tokenUri, String jwksUri, String userinfoUri) {
        return new PilotClientRegistrationFactory.EndpointOverrides(
                "https://idp.example.gov/realms/portal",
                "permission-pilot",
                "client-secret",
                "https://pilot.example.gov/api/v1/auth/callback",
                "openid profile",
                discovery,
                authUri, tokenUri, jwksUri, userinfoUri);
    }

    @Test
    @DisplayName("显式端点齐全时装配成功")
    void explicitEndpointsBuild() {
        ClientRegistration registration = PilotClientRegistrationFactory.build(
                overrides(false,
                        "https://idp.example.gov/auth", "https://idp.example.gov/token",
                        "https://idp.example.gov/certs", "https://idp.example.gov/userinfo"));
        assertThat(registration.getRegistrationId()).isEqualTo(PilotClientRegistrationFactory.REGISTRATION_ID);
        assertThat(registration.getClientId()).isEqualTo("permission-pilot");
        assertThat(registration.getAuthorizationGrantType()).isEqualTo(AuthorizationGrantType.AUTHORIZATION_CODE);
        assertThat(registration.getProviderDetails().getAuthorizationUri()).isEqualTo("https://idp.example.gov/auth");
        assertThat(registration.getProviderDetails().getTokenUri()).isEqualTo("https://idp.example.gov/token");
        assertThat(registration.getProviderDetails().getJwkSetUri()).isEqualTo("https://idp.example.gov/certs");
        assertThat(registration.getProviderDetails().getIssuerUri()).isEqualTo("https://idp.example.gov/realms/portal");
    }

    @Test
    @DisplayName("缺必填端点时在装配末尾失败，并列出缺项")
    void missingEndpointFailsAtEnd() {
        assertThatThrownBy(() -> PilotClientRegistrationFactory.build(
                overrides(false, null, "https://idp.example.gov/token", "https://idp.example.gov/certs", null)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("authorizationUri");
    }

    @Test
    @DisplayName("userinfo 允许缺省")
    void userinfoIsOptional() {
        ClientRegistration registration = PilotClientRegistrationFactory.build(
                overrides(false, "https://idp.example.gov/auth", "https://idp.example.gov/token",
                        "https://idp.example.gov/certs", null));
        assertThat(registration.getProviderDetails().getUserInfoEndpoint().getUri()).isNull();
    }

    @Test
    @DisplayName("applyExplicit 只覆写非空项")
    void applyExplicitOnlyOverridesNonBlank() {
        ClientRegistration.Builder builder = ClientRegistration.withRegistrationId("pilot")
                .clientId("id")
                .clientSecret("secret")
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri("https://pilot.example.gov/cb")
                .authorizationUri("https://from-metadata.example.gov/auth")
                .tokenUri("https://from-metadata.example.gov/token")
                .jwkSetUri("https://from-metadata.example.gov/certs")
                .scope("openid");
        // 只给授权端点，其余留空：metadata 值不能被冲掉
        PilotClientRegistrationFactory.applyExplicit(builder,
                overrides(false, "https://explicit.example.gov/auth", null, null, null));
        ClientRegistration built = builder.build();
        assertThat(built.getProviderDetails().getAuthorizationUri()).isEqualTo("https://explicit.example.gov/auth");
        assertThat(built.getProviderDetails().getTokenUri()).isEqualTo("https://from-metadata.example.gov/token");
        assertThat(built.getProviderDetails().getJwkSetUri()).isEqualTo("https://from-metadata.example.gov/certs");
    }

    @Test
    @DisplayName("空字符串视为未配置，不覆盖 metadata")
    void blankStringDoesNotOverride() {
        ClientRegistration.Builder builder = ClientRegistration.withRegistrationId("pilot")
                .clientId("id").clientSecret("secret")
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri("https://pilot.example.gov/cb")
                .authorizationUri("https://from-metadata.example.gov/auth")
                .tokenUri("https://from-metadata.example.gov/token")
                .jwkSetUri("https://from-metadata.example.gov/certs");
        PilotClientRegistrationFactory.applyExplicit(builder,
                overrides(false, "   ", "", null, null));
        ClientRegistration built = builder.build();
        assertThat(built.getProviderDetails().getAuthorizationUri()).isEqualTo("https://from-metadata.example.gov/auth");
        assertThat(built.getProviderDetails().getJwkSetUri()).isEqualTo("https://from-metadata.example.gov/certs");
    }

    @Test
    @DisplayName("redirectUri 按注册里的值原样保留")
    void redirectUriComesFromBase() {
        ClientRegistration registration = PilotClientRegistrationFactory.build(
                overrides(false, "https://idp.example.gov/auth", "https://idp.example.gov/token",
                        "https://idp.example.gov/certs", null));
        assertThat(registration.getRedirectUri())
                .isEqualTo("https://pilot.example.gov/api/v1/auth/callback");
    }

    @Test
    @DisplayName("空格分隔的 scope 被拆成集合")
    void scopesAreSplit() {
        assertThat(PilotClientRegistrationFactory.parseScopes("openid profile email"))
                .containsExactly("openid", "profile", "email");
        assertThat(PilotClientRegistrationFactory.parseScopes("openid,profile"))
                .containsExactly("openid", "profile");
        assertThat(PilotClientRegistrationFactory.parseScopes("   "))
                .containsExactly("openid");
        assertThat(PilotClientRegistrationFactory.parseScopes(null))
                .containsExactly("openid");
    }
}
