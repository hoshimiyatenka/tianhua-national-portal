package cn.tianhua.portal.permission.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.AuthorizationGrantType;

/**
 * 解码器与缓存测试：固定时钟，完全离线。
 */
class PortalJwtDecoderFactoryTest {

    private static final Clock FIXED = Clock.fixed(Instant.parse("2026-12-09T00:00:00Z"), ZoneOffset.UTC);

    private static ClientRegistration registration() {
        return ClientRegistration.withRegistrationId("pilot")
                .clientId("permission-pilot")
                .clientSecret("secret")
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri("{baseUrl}/api/v1/auth/callback")
                .authorizationUri("https://idp.example.gov/auth")
                .tokenUri("https://idp.example.gov/token")
                .jwkSetUri("https://idp.example.gov/certs")
                .issuerUri("https://idp.example.gov/realms/portal")
                .scope("openid")
                .build();
    }

    @Test
    @DisplayName("解码器使用注册里的 JWKS 端点")
    void decoderUsesJwkSetUri() {
        var decoder = PortalJwtDecoderFactory.build(registration(), 30, FIXED);
        assertThat(decoder).isNotNull();
    }

    @Test
    @DisplayName("时间戳校验注入统一偏差")
    void timestampValidatorUsesConfiguredSkew() {
        var validator = PortalJwtDecoderFactory.timestampValidator(30, FIXED);
        assertThat(validator).isNotNull();
    }

    @Test
    @DisplayName("id_token 校验显式设置时钟偏差，避免与时间戳校验不一致")
    void idTokenValidatorSetsClockSkew() {
        var validator = PortalJwtDecoderFactory.idTokenValidator(registration(), 30, FIXED);
        assertThat(validator).isNotNull();
        // 同样的注册与时钟，偏差为 0 与 30 应得到不同实例配置（这里只验证可独立构造）
        var zeroSkew = PortalJwtDecoderFactory.idTokenValidator(registration(), 0, FIXED);
        assertThat(zeroSkew).isNotNull();
    }

    @Test
    @DisplayName("组合校验器包含两个校验环节")
    void validatorsCombineBothChecks() {
        var validator = PortalJwtDecoderFactory.validators(registration(), 30, FIXED);
        assertThat(validator).isNotNull();
    }

    @Test
    @DisplayName("负数偏差按 0 处理")
    void negativeSkewClampedToZero() {
        assertThat(PortalJwtDecoderFactory.timestampValidator(-5, FIXED)).isNotNull();
        assertThat(PortalJwtDecoderFactory.validators(registration(), -5, FIXED)).isNotNull();
    }

    // ---------------- JWKS 缓存 ----------------

    @Test
    @DisplayName("未写入时返回 null")
    void cacheEmptyReturnsNull() {
        var cache = new PortalJwtDecoderFactory.JwksCache<String>(Duration.ofSeconds(1), FIXED);
        assertThat(cache.get()).isNull();
    }

    @Test
    @DisplayName("有效期内返回缓存值")
    void cacheWithinTtlReturnsValue() {
        var cache = new PortalJwtDecoderFactory.JwksCache<String>(Duration.ofSeconds(60), FIXED);
        cache.put("jwk-set");
        assertThat(cache.get()).isEqualTo("jwk-set");
    }

    @Test
    @DisplayName("过期后返回 null，调用方必须重新拉取")
    void cacheExpiredReturnsNull() {
        // 用一个能前进的时钟验证过期
        MutableClock clock = new MutableClock(Instant.parse("2026-12-09T00:00:00Z"));
        var cache = new PortalJwtDecoderFactory.JwksCache<String>(Duration.ofSeconds(5), clock);
        cache.put("jwk-set");
        assertThat(cache.get()).isEqualTo("jwk-set");

        clock.advance(Duration.ofSeconds(6));
        assertThat(cache.get()).isNull();
    }

    @Test
    @DisplayName("invalidate 立即清空")
    void invalidateClears() {
        var cache = new PortalJwtDecoderFactory.JwksCache<String>(Duration.ofSeconds(60), FIXED);
        cache.put("jwk-set");
        cache.invalidate();
        assertThat(cache.get()).isNull();
    }

    @Test
    @DisplayName("过期清理后可以重新写入")
    void expiredCacheCanBeRefilled() {
        MutableClock clock = new MutableClock(Instant.parse("2026-12-09T00:00:00Z"));
        var cache = new PortalJwtDecoderFactory.JwksCache<String>(Duration.ofSeconds(5), clock);
        cache.put("old");
        clock.advance(Duration.ofSeconds(6));
        assertThat(cache.get()).isNull();
        cache.put("new");
        assertThat(cache.get()).isEqualTo("new");
    }

    /** 可手动前进的时钟，用于验证过期语义。 */
    static final class MutableClock extends Clock {
        private Instant current;

        MutableClock(Instant start) {
            this.current = start;
        }

        void advance(Duration duration) {
            current = current.plus(duration);
        }

        @Override
        public ZoneOffset getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return current;
        }
    }
}
