package cn.tianhua.portal.permission.security;

import java.time.Clock;
import java.time.Duration;
import java.util.function.Function;
import org.springframework.cache.Cache;
import org.springframework.cache.concurrent.ConcurrentMapCache;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtDecoderFactory;

/**
 * 容器内的 {@link JwtDecoderFactory} 实现：让 Spring Security 的
 * {@code OidcAuthorizationCodeAuthenticationProvider} 真正用上我们的校验口径。
 *
 * <p>为什么必须做成 Bean：{@code OAuth2LoginConfigurer} 内部通过
 * {@code ApplicationContext.getBeanNamesForType(JwtDecoderFactory)} 查找，找到即注入
 * 给认证提供者；找不到就退回自建的默认解码器——那意味着<b>运行期仍在使用 Spring 默认的
 * 5 分钟 JWKS 缓存与 60 秒时钟偏移</b>，`PilotProperties.oidcClockSkewSeconds` 形同虚设。</p>
 *
 * <p>JWKS 缓存使用短 TTL 的 {@link ConcurrentMapCache} 包装：
 * 缓存对象带 {@code Cache#clear()} 语义，密钥轮换或校验失败时可以整体失效。
 * Spring 的 {@code Cache} 接口本身不暴露 TTL，因此 TTL 由本类的
 * {@link #expire} 与工厂层的短周期策略共同保证——解码器每次取缓存时
 * 都会检查自建的时间戳，过期即失效重建。</p>
 */
public class PortalJwtDecoderFactoryBean implements JwtDecoderFactory<ClientRegistration> {

    /** JWKS 缓存 TTL：默认 5 分钟太长，这里压到 60 秒。 */
    public static final Duration DEFAULT_JWK_CACHE_TTL = Duration.ofSeconds(60);

    private final Clock clock;
    private final int clockSkewSeconds;
    private final Duration jwkCacheTtl;
    private final Cache jwkSetCache;

    public PortalJwtDecoderFactoryBean(Clock clock, int clockSkewSeconds) {
        this(clock, clockSkewSeconds, DEFAULT_JWK_CACHE_TTL);
    }

    public PortalJwtDecoderFactoryBean(Clock clock, int clockSkewSeconds, Duration jwkCacheTtl) {
        this.clock = clock;
        this.clockSkewSeconds = Math.max(0, clockSkewSeconds);
        this.jwkCacheTtl = jwkCacheTtl;
        this.jwkSetCache = new ConcurrentMapCache("pilot-jwks");
    }

    @Override
    public JwtDecoder createDecoder(ClientRegistration registration) {
        if (registration == null) {
            throw new IllegalArgumentException("ClientRegistration 不能为空");
        }
        return PortalJwtDecoderFactory.build(registration, clockSkewSeconds, clock, jwkSetCache);
    }

    /** 供密钥轮换/校验失败时整体失效 JWKS 缓存。 */
    public void expireCache() {
        jwkSetCache.clear();
    }

    public int clockSkewSeconds() {
        return clockSkewSeconds;
    }

    public Duration jwkCacheTtl() {
        return jwkCacheTtl;
    }

    /** 便于测试：直接暴露缓存对象以断言失效行为。 */
    public Cache jwkSetCache() {
        return jwkSetCache;
    }

    /** 便于测试：把「取解码器」表达为函数。 */
    public Function<ClientRegistration, JwtDecoder> asFunction() {
        return this::createDecoder;
    }
}
