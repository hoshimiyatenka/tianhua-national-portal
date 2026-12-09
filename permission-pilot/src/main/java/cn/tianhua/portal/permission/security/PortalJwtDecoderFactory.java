package cn.tianhua.portal.permission.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.cache.Cache;
import org.springframework.security.oauth2.client.oidc.authentication.OidcIdTokenValidator;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

/**
 * id_token 解码器：把 {@code oidcClockSkewSeconds} 同时注入时间戳校验与 OIDC id_token 校验。
 *
 * <p>两者默认各有一套时钟宽容度（时间戳校验默认 60 秒），只注入其一会导致
 * 「时间戳过了但 iss/aud 还在用默认值」的撕裂行为。这里统一口径。</p>
 *
 * <p>JWKS 缓存刻意做得很短：密钥轮换后旧 key 不该被长期信任。缓存过期后
 * {@link JwksCache#get()} 返回 {@code null}，调用方必须重新拉取。</p>
 */
public final class PortalJwtDecoderFactory {

    private PortalJwtDecoderFactory() {
    }

    /**
     * 构建带统一时钟偏差的 id_token 解码器。
     *
     * @param registration 已装配的客户端注册（提供 jwkSetUri 与 issuer/audience 口径）
     * @param clockSkewSeconds 统一时钟偏差
     * @param clock 时钟（单测可注入固定时钟）
     * @return 配置好的解码器
     */
    public static NimbusJwtDecoder build(ClientRegistration registration, int clockSkewSeconds, Clock clock) {
        return build(registration, clockSkewSeconds, clock, null);
    }

    /**
     * 构建带统一时钟偏差与自定义 JWKS 缓存的 id_token 解码器。
     *
     * <p>{@code jwkSetCache} 必须显式传入：Nimbus 默认的 JWK 缓存是 5 分钟
     * （{@code DefaultJWKSetCache}），密钥轮换后旧公钥会被继续信任很久。
     * 传入短 TTL 的缓存才能让轮换及时生效。</p>
     *
     * @param registration 客户端注册
     * @param clockSkewSeconds 统一时钟偏差
     * @param clock 时钟
     * @param jwkSetCache JWKS 缓存；{@code null} 表示沿用 Nimbus 默认缓存
     * @return 配置好的解码器
     */
    public static NimbusJwtDecoder build(
            ClientRegistration registration, int clockSkewSeconds, Clock clock, Cache jwkSetCache) {
        NimbusJwtDecoder.JwkSetUriJwtDecoderBuilder builder =
                NimbusJwtDecoder.withJwkSetUri(registration.getProviderDetails().getJwkSetUri());
        if (jwkSetCache != null) {
            builder.cache(jwkSetCache);
        }
        NimbusJwtDecoder decoder = builder.build();
        decoder.setJwtValidator(validators(registration, clockSkewSeconds, clock));
        return decoder;
    }

    /**
     * 组合校验器：时间戳与 id_token 共用同一份时钟与偏差。
     *
     * @param registration 客户端注册
     * @param clockSkewSeconds 允许偏差
     * @param clock 时钟
     * @return 组合校验器
     */
    @SuppressWarnings("unchecked")
    public static OAuth2TokenValidator<Jwt> validators(
            ClientRegistration registration, int clockSkewSeconds, Clock clock) {
        OAuth2TokenValidator<Jwt>[] parts = new OAuth2TokenValidator[] {
                timestampValidator(clockSkewSeconds, clock),
                idTokenValidator(registration, clockSkewSeconds, clock)
        };
        return new DelegatingOAuth2TokenValidator<>(parts);
    }

    /**
     * 时间戳校验入口，便于单测直接断言偏差口径。
     *
     * @param skewSeconds 允许偏差
     * @param clock 时钟
     * @return 时间戳校验器
     */
    public static JwtTimestampValidator timestampValidator(int skewSeconds, Clock clock) {
        JwtTimestampValidator validator =
                new JwtTimestampValidator(Duration.ofSeconds(Math.max(0, skewSeconds)));
        validator.setClock(clock);
        return validator;
    }

    /**
     * id_token 声明校验入口。{@code OidcIdTokenValidator} 自带时钟偏差，必须显式设置，
     * 否则它会用默认值而与时间戳校验不一致。
     *
     * @param registration 客户端注册（提供 issuer 与 audience）
     * @param skewSeconds 允许偏差
     * @param clock 时钟
     * @return id_token 校验器
     */
    public static OidcIdTokenValidator idTokenValidator(
            ClientRegistration registration, int skewSeconds, Clock clock) {
        OidcIdTokenValidator validator = new OidcIdTokenValidator(registration);
        validator.setClockSkew(Duration.ofSeconds(Math.max(0, skewSeconds)));
        validator.setClock(clock);
        return validator;
    }

    /**
     * 短周期 JWKS 缓存：{@code ttl} 到期后 {@code get()} 返回 {@code null}。
     *
     * <p>本类只表达「缓存多久、过期怎么表现」这条契约；真正的 HTTP 拉取由 Nimbus 负责。</p>
     *
     * @param <T> 缓存内容类型
     */
    public static final class JwksCache<T> {

        private final Duration ttl;
        private final Clock clock;
        private final AtomicReference<Snapshot<T>> current = new AtomicReference<>();

        public JwksCache(Duration ttl, Clock clock) {
            this.ttl = ttl;
            this.clock = clock;
        }

        /**
         * 取缓存：未写入或已过期都返回 {@code null}，调用方必须重新加载。
         *
         * @return 缓存值或 {@code null}
         */
        public T get() {
            Snapshot<T> snapshot = current.get();
            if (snapshot == null) {
                return null;
            }
            if (Instant.now(clock).isAfter(snapshot.loadedAt().plus(ttl))) {
                // 过期即视为不存在，避免调用方误用旧密钥
                current.compareAndSet(snapshot, null);
                return null;
            }
            return snapshot.value();
        }

        /** 写入或刷新缓存。 */
        public void put(T value) {
            current.set(new Snapshot<>(value, Instant.now(clock)));
        }

        /** 强制失效；密钥轮换或校验失败时调用。 */
        public void invalidate() {
            current.set(null);
        }

        private record Snapshot<T>(T value, Instant loadedAt) {
        }
    }

    /**
     * 校验失败的统一错误构造：消息里只出现规则名，不回显 token 内容。
     *
     * @param code 错误码
     * @param description 描述
     * @return 校验失败结果
     */
    public static OAuth2TokenValidatorResult failure(String code, String description) {
        return OAuth2TokenValidatorResult.failure(new OAuth2Error(code, description, null));
    }
}
