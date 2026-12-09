package cn.tianhua.portal.permission.config;

import static org.assertj.core.api.Assertions.assertThat;

import cn.tianhua.portal.permission.security.PilotClientRegistrationFactory;
import cn.tianhua.portal.permission.security.PortalJwtDecoderFactoryBean;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.jwt.JwtDecoderFactory;

/**
 * 真容器级装配测试：在一个真实的 Spring {@link AnnotationConfigApplicationContext} 里
 * 断言 {@code JwtDecoderFactory} 按类型可被发现。
 *
 * <p>这是修复 2 的硬证据。{@code OAuth2LoginConfigurer.getJwtDecoderFactoryBean()} 内部执行的是
 * {@code ApplicationContext.getBeanNamesForType(ResolvableType.forClass(JwtDecoderFactory.class))}，
 * 找到即注入给 {@code OidcAuthorizationCodeAuthenticationProvider}；找不到就退回自建解码器，
 * 继续使用默认的 5 分钟 JWKS 缓存与 60 秒时钟偏移。</p>
 *
 * <p>不启动完整 Spring Boot：避免引入数据源与 Flyway，保持单测离线可跑。</p>
 */
class JwtDecoderFactoryBeanRegistrationTest {

    private static PilotProperties properties() {
        return new PilotProperties(
                PilotProperties.MODE_FORMAL, "https://pilot.example.gov", true,
                "https://idp.example.gov/realms/portal", "permission-pilot", "secret", false,
                "https://idp.example.gov/auth", "https://idp.example.gov/token",
                "https://idp.example.gov/certs", null, 45, 5);
    }

    /** 只装配本测试关心的两个 Bean，其余（HttpSecurity 等）不参与。 */
    @Configuration
    static class FactoryOnlyConfig {

        @Bean
        PilotProperties pilotProperties() {
            return properties();
        }

        @Bean
        ClientRegistrationRepository clientRegistrationRepository(PilotProperties properties) {
            return new SecurityConfig().clientRegistrationRepository(properties);
        }

        @Bean
        JwtDecoderFactory<ClientRegistration> jwtDecoderFactory(PilotProperties properties) {
            // 复用被测试的 @Bean 方法本体，确保断言对象与生产装配一致
            return new SecurityConfig().jwtDecoderFactory(properties);
        }
    }

    @Test
    @DisplayName("容器按类型只找到一个 JwtDecoderFactory，且是我们那个")
    void contextResolvesExactlyOneJwtDecoderFactory() {
        try (AnnotationConfigApplicationContext context =
                     new AnnotationConfigApplicationContext(FactoryOnlyConfig.class)) {

            String[] names = context.getBeanNamesForType(JwtDecoderFactory.class);
            assertThat(names).hasSize(1);

            @SuppressWarnings("unchecked")
            JwtDecoderFactory<ClientRegistration> factory =
                    (JwtDecoderFactory<ClientRegistration>) context.getBean("jwtDecoderFactory");

            assertThat(factory).isInstanceOf(PortalJwtDecoderFactoryBean.class);
        }
    }

    @Test
    @DisplayName("容器里的工厂读到了 PilotProperties 的时钟偏差")
    void beanUsesPropertiesClockSkew() {
        try (AnnotationConfigApplicationContext context =
                     new AnnotationConfigApplicationContext(FactoryOnlyConfig.class)) {

            PortalJwtDecoderFactoryBean bean = context.getBean(PortalJwtDecoderFactoryBean.class);
            PilotProperties properties = context.getBean(PilotProperties.class);

            assertThat(properties.clockSkewSeconds()).isEqualTo(45);
            assertThat(bean.clockSkewSeconds()).isEqualTo(properties.clockSkewSeconds());
        }
    }

    @Test
    @DisplayName("容器里的工厂能真实产出解码器")
    void beanProducesDecoderForRegistration() {
        try (AnnotationConfigApplicationContext context =
                     new AnnotationConfigApplicationContext(FactoryOnlyConfig.class)) {

            PortalJwtDecoderFactoryBean bean = context.getBean(PortalJwtDecoderFactoryBean.class);
            ClientRegistrationRepository repository = context.getBean(ClientRegistrationRepository.class);
            ClientRegistration registration =
                    repository.findByRegistrationId(PilotClientRegistrationFactory.REGISTRATION_ID);

            assertThat(registration).isNotNull();
            assertThat(bean.createDecoder(registration)).isNotNull();
        }
    }

    @Test
    @DisplayName("容器里的注册回调路径与标准路径一致")
    void containerRedirectUriUsesStandardPath() {
        try (AnnotationConfigApplicationContext context =
                     new AnnotationConfigApplicationContext(FactoryOnlyConfig.class)) {

            ClientRegistrationRepository repository = context.getBean(ClientRegistrationRepository.class);
            ClientRegistration registration =
                    repository.findByRegistrationId(PilotClientRegistrationFactory.REGISTRATION_ID);

            assertThat(registration.getRedirectUri())
                    .isEqualTo("https://pilot.example.gov" + SecurityConfig.REDIRECT_PATH);
        }
    }
}
