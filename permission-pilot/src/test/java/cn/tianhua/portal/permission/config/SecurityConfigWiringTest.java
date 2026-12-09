package cn.tianhua.portal.permission.config;

import static org.assertj.core.api.Assertions.assertThat;

import cn.tianhua.portal.permission.security.PilotClientRegistrationFactory;
import cn.tianhua.portal.permission.security.PilotClientRegistrationRepository;
import cn.tianhua.portal.permission.security.PortalJwtDecoderFactoryBean;
import java.time.Clock;
import java.time.Duration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.jwt.JwtDecoderFactory;

/**
 * 装配一致性测试（修复 2）：回调路径与 {@code oauth2Login} 监听路径不得分歧，
 * 且容器里必须真的存在 {@code JwtDecoderFactory} Bean。
 *
 * <p>这两个断言对应两个真实的运行期缺陷：</p>
 * <ul>
 *   <li>注册里写成 {@code /api/v1/auth/callback} 而 {@code oauth2Login} 默认只监听
 *       {@code /login/oauth2/code/pilot}，回调会 404/401；</li>
 *   <li>没有 {@code JwtDecoderFactory} Bean 时，{@code OAuth2LoginConfigurer} 自建解码器，
 *       继续用 5 分钟 JWKS 缓存与 60 秒时钟偏移，配置项形同虚设。</li>
 * </ul>
 */
class SecurityConfigWiringTest {

    private static SecurityConfig config() {
        return new SecurityConfig();
    }

    private static PilotProperties properties(String baseUrl) {
        return new PilotProperties(
                PilotProperties.MODE_FORMAL, baseUrl, true,
                "https://idp.example.gov/realms/portal", "permission-pilot", "secret", false,
                "https://idp.example.gov/auth", "https://idp.example.gov/token",
                "https://idp.example.gov/certs", null, 45, 5);
    }

    @Test
    @DisplayName("标准回调路径常量与 Spring Security 默认一致")
    void redirectPathMatchesSpringDefault() {
        // 默认监听路径就是 /login/oauth2/code/{registrationId}
        assertThat(SecurityConfig.REDIRECT_PATH).isEqualTo("/login/oauth2/code/pilot");
        assertThat(SecurityConfig.REDIRECT_PATH)
                .isEqualTo("/login/oauth2/code/" + PilotClientRegistrationFactory.REGISTRATION_ID);
    }

    @Test
    @DisplayName("ClientRegistration.redirectUri 与 oauth2Login 监听路径一致")
    void redirectUriAgreesWithCallbackPath() {
        ClientRegistrationRepository repository =
                config().clientRegistrationRepository(properties("https://pilot.example.gov"));
        ClientRegistration registration =
                repository.findByRegistrationId(PilotClientRegistrationFactory.REGISTRATION_ID);

        assertThat(registration).isNotNull();
        String redirectUri = registration.getRedirectUri();
        assertThat(redirectUri).endsWith(SecurityConfig.REDIRECT_PATH);
        assertThat(redirectUri).isEqualTo("https://pilot.example.gov" + SecurityConfig.REDIRECT_PATH);
        // 绝不能再出现自造的旧路径
        assertThat(redirectUri).doesNotContain("/api/v1/auth/callback");
    }

    @Test
    @DisplayName("基址结尾带斜杠时不产生双斜杠")
    void trailingSlashBaseUrlIsNormalized() {
        ClientRegistrationRepository repository =
                config().clientRegistrationRepository(properties("https://pilot.example.gov/"));
        ClientRegistration registration =
                repository.findByRegistrationId(PilotClientRegistrationFactory.REGISTRATION_ID);
        assertThat(registration.getRedirectUri())
                .isEqualTo("https://pilot.example.gov" + SecurityConfig.REDIRECT_PATH);
        assertThat(registration.getRedirectUri()).doesNotContain("//login");
    }

    @Test
    @DisplayName("JwtDecoderFactory Bean 带上配置的时钟偏差")
    void jwtDecoderFactoryCarriesConfiguredSkew() {
        JwtDecoderFactory<ClientRegistration> factory =
                config().jwtDecoderFactory(properties("https://pilot.example.gov"));

        assertThat(factory).isInstanceOf(PortalJwtDecoderFactoryBean.class);
        PortalJwtDecoderFactoryBean bean = (PortalJwtDecoderFactoryBean) factory;
        // properties 里显式写了 45，若 Bean 没读到配置就会是默认 30
        assertThat(bean.clockSkewSeconds()).isEqualTo(45);
    }

    @Test
    @DisplayName("工厂能真实产出解码器，且使用短周期 JWKS 缓存")
    void factoryProducesDecoderWithShortCache() {
        JwtDecoderFactory<ClientRegistration> factory =
                config().jwtDecoderFactory(properties("https://pilot.example.gov"));
        PortalJwtDecoderFactoryBean bean = (PortalJwtDecoderFactoryBean) factory;

        // 默认 5 分钟太长，必须被压到 60 秒
        assertThat(bean.jwkCacheTtl()).isEqualTo(Duration.ofSeconds(60));
        assertThat(bean.jwkCacheTtl()).isLessThan(Duration.ofMinutes(5));

        ClientRegistration registration =
                config().clientRegistrationRepository(properties("https://pilot.example.gov"))
                        .findByRegistrationId(PilotClientRegistrationFactory.REGISTRATION_ID);
        assertThat(bean.createDecoder(registration)).isNotNull();
    }

    @Test
    @DisplayName("JWKS 缓存可整体失效")
    void jwksCacheCanBeExpired() {
        PortalJwtDecoderFactoryBean bean =
                (PortalJwtDecoderFactoryBean) config().jwtDecoderFactory(properties("https://pilot.example.gov"));
        bean.jwkSetCache().put("k1", "v1");
        assertThat(bean.jwkSetCache().get("k1", String.class)).isEqualTo("v1");
        bean.expireCache();
        assertThat(bean.jwkSetCache().get("k1", String.class)).isNull();
    }

    @Test
    @DisplayName("工厂对 null 注册直接拒绝")
    void factoryRejectsNullRegistration() {
        PortalJwtDecoderFactoryBean bean = new PortalJwtDecoderFactoryBean(Clock.systemUTC(), 30);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> bean.createDecoder(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("ClientRegistration");
    }
}
