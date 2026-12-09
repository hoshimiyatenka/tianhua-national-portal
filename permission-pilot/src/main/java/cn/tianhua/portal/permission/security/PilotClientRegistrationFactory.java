package cn.tianhua.portal.permission.security;

import java.util.LinkedHashSet;
import java.util.Set;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrations;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.ClientAuthenticationMethod;
import org.springframework.util.StringUtils;

/**
 * 装配唯一的 OIDC 客户端注册。
 *
 * <p>两种来源：</p>
 * <ul>
 *   <li>{@code oidcUseDiscovery=true}：由 issuer 拉取元数据，端点以大括号内的结果为准；</li>
 *   <li>{@code oidcUseDiscovery=false}：不联网，四个端点必须显式给出。</li>
 * </ul>
 *
 * <p>无论哪种来源，显式配置的端点都只**覆写非空项**，不会把已获取的元数据整体冲掉；
 * 装配末尾再统一校验必填端点，避免把 null 端点装进过滤器链。</p>
 */
public final class PilotClientRegistrationFactory {

    public static final String REGISTRATION_ID = "pilot";

    private PilotClientRegistrationFactory() {
    }

    /**
     * 构建客户端注册。
     *
     * @return 已校验的客户端注册
     * @throws IllegalStateException 必填端点缺失时
     */
    public static ClientRegistration build(EndpointOverrides overrides) {
        ClientRegistration.Builder builder = baseBuilder(overrides);
        builder = applyExplicit(builder, overrides);
        ClientRegistration registration = builder.build();
        // 必填校验以「显式配置」为准：builder 里可能是占位值，不能据此判定已配置
        requireComplete(registration, overrides);
        return registration;
    }

    private static ClientRegistration.Builder baseBuilder(EndpointOverrides overrides) {
        // scope 是 Set：不接受空格分隔的整串，必须拆开逐个加入
        Set<String> scopes = parseScopes(overrides.scope());
        if (overrides.useDiscovery()) {
            // 元数据只提供端点与能力，issuer 显式传入以保证校验口径固定
            return ClientRegistrations.fromOidcIssuerLocation(overrides.issuer())
                    .registrationId(REGISTRATION_ID)
                    .clientId(overrides.clientId())
                    .clientSecret(overrides.clientSecret())
                    .clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_BASIC)
                    .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                    .redirectUri(overrides.redirectUri())
                    .scope(scopes)
                    .issuerUri(overrides.issuer());
        }
        // 不联网路径：先铺一个空壳，端点全部交给 applyExplicit 填。
        // 授权端点与令牌端点必须先给占位值，否则 builder.build() 会在校验必填项时抛错、
        // 从而掩盖下面 requireComplete 给出的可读缺项清单。
        return ClientRegistration.withRegistrationId(REGISTRATION_ID)
                .clientId(overrides.clientId())
                .clientSecret(overrides.clientSecret())
                .clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_BASIC)
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri(overrides.redirectUri())
                .scope(scopes)
                .issuerUri(overrides.issuer())
                .authorizationUri(placeholder(overrides.authorizationUri()))
                .tokenUri(placeholder(overrides.tokenUri()))
                .jwkSetUri(placeholder(overrides.jwksUri()));
    }

    /** 空格/逗号分隔的 scope 拆成集合；空值回落到 openid。 */
    static Set<String> parseScopes(String raw) {
        Set<String> scopes = new LinkedHashSet<>();
        if (StringUtils.hasText(raw)) {
            for (String token : raw.trim().split("[,\\s]+")) {
                if (!token.isBlank()) {
                    scopes.add(token);
                }
            }
        }
        if (scopes.isEmpty()) {
            scopes.add("openid");
        }
        return scopes;
    }

    /**
     * builder 的端点占位：{@code requireComplete} 会给出真正的缺项说明，
     * 这里只要保证 builder 不先抛 {@code IllegalArgumentException}。
     */
    private static String placeholder(String value) {
        return StringUtils.hasText(value) ? value : "https://unset.invalid/";
    }

    /**
     * 显式端点逐项覆写：只覆盖非空项，不冲掉 discovery 已取得的元数据。
     *
     * @param builder 目标 builder
     * @param overrides 显式配置
     * @return 覆写后的 builder
     */
    static ClientRegistration.Builder applyExplicit(ClientRegistration.Builder builder, EndpointOverrides overrides) {
        if (StringUtils.hasText(overrides.authorizationUri())) {
            builder.authorizationUri(overrides.authorizationUri());
        }
        if (StringUtils.hasText(overrides.tokenUri())) {
            builder.tokenUri(overrides.tokenUri());
        }
        if (StringUtils.hasText(overrides.jwksUri())) {
            builder.jwkSetUri(overrides.jwksUri());
        }
        if (StringUtils.hasText(overrides.userinfoUri())) {
            builder.userInfoUri(overrides.userinfoUri());
        }
        if (StringUtils.hasText(overrides.issuer())) {
            builder.issuerUri(overrides.issuer());
        }
        if (StringUtils.hasText(overrides.redirectUri())) {
            builder.redirectUri(overrides.redirectUri());
        }
        return builder;
    }

    /** 装配末尾的完整性校验：缺任何一个都会让登录链路在运行期才炸，这里提前拦。 */
    static void requireComplete(ClientRegistration registration) {
        requireComplete(registration, null);
    }

    /**
     * 完整性校验。{@code useDiscovery=false} 时端点必须来自显式配置，
     * 不能把 builder 的占位值当作已配置。
     *
     * @param registration 已装配的注册
     * @param overrides 显式配置（可为 {@code null}，此时只校验注册结果本身）
     */
    static void requireComplete(ClientRegistration registration, EndpointOverrides overrides) {
        Set<String> missing = new LinkedHashSet<>();
        if (!StringUtils.hasText(registration.getClientId())) {
            missing.add("clientId");
        }
        if (!StringUtils.hasText(registration.getClientSecret())) {
            missing.add("clientSecret");
        }
        if (overrides != null && !overrides.useDiscovery()) {
            // 不联网路径：只认显式值
            if (!StringUtils.hasText(overrides.authorizationUri())) {
                missing.add("authorizationUri");
            }
            if (!StringUtils.hasText(overrides.tokenUri())) {
                missing.add("tokenUri");
            }
            if (!StringUtils.hasText(overrides.jwksUri())) {
                missing.add("jwkSetUri");
            }
        } else {
            if (!StringUtils.hasText(registration.getProviderDetails().getAuthorizationUri())) {
                missing.add("authorizationUri");
            }
            if (!StringUtils.hasText(registration.getProviderDetails().getTokenUri())) {
                missing.add("tokenUri");
            }
            if (!StringUtils.hasText(registration.getProviderDetails().getJwkSetUri())) {
                missing.add("jwkSetUri");
            }
        }
        if (!StringUtils.hasText(registration.getRedirectUri())) {
            missing.add("redirectUri");
        }
        if (!missing.isEmpty()) {
            throw new IllegalStateException("OIDC 客户端注册缺少必填端点：" + String.join(", ", missing));
        }
    }

    /**
     * 端点覆写参数。{@code useDiscovery=false} 时就靠这些显式值。
     *
     * @param issuer OIDC issuer
     * @param clientId 客户端标识（即 audience）
     * @param clientSecret 客户端密钥
     * @param redirectUri 回调地址
     * @param scope 申请的 scope
     * @param useDiscovery 是否用 issuer 拉元数据
     * @param authorizationUri 授权端点
     * @param tokenUri 令牌端点
     * @param jwksUri JWKS 端点
     * @param userinfoUri UserInfo 端点
     */
    public record EndpointOverrides(
            String issuer,
            String clientId,
            String clientSecret,
            String redirectUri,
            String scope,
            boolean useDiscovery,
            String authorizationUri,
            String tokenUri,
            String jwksUri,
            String userinfoUri
    ) {
    }
}
