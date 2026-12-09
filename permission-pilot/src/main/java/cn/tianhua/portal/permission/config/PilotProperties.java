package cn.tianhua.portal.permission.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 权限系统的运行期配置。
 *
 * <p>全部字段都带安全默认值；{@code formal} 模式下由启动期防误配把缺失项拦在启动之前。
 * 本类刻意不提供 {@code toString()}，避免密钥被日志打印。</p>
 *
 * @param enforcementMode {@code formal}（默认）或 {@code dev}
 * @param publicBaseUrl 对外基址，必须是绝对 URL
 * @param cookieSecure 会话 Cookie 是否只走 HTTPS
 * @param oidcIssuer OIDC issuer，用作 iss 校验
 * @param oidcAudience OIDC audience，用作 aud 校验
 * @param oidcSecret 客户端密钥，只经环境变量注入
 * @param oidcUseDiscovery 是否用 issuer 拉取元数据
 * @param oidcAuthorizationUri 授权端点（use-discovery=false 时必填）
 * @param oidcTokenUri 令牌端点
 * @param oidcJwksUri JWKS 端点
 * @param oidcUserinfoUri UserInfo 端点
 * @param oidcClockSkewSeconds 允许的时钟偏差（秒）
 * @param reauthMaxMinutes 二次确认的有效窗口（分钟）
 */
@ConfigurationProperties(prefix = "pilot")
public record PilotProperties(
        String enforcementMode,
        String publicBaseUrl,
        Boolean cookieSecure,
        String oidcIssuer,
        String oidcAudience,
        String oidcSecret,
        Boolean oidcUseDiscovery,
        String oidcAuthorizationUri,
        String oidcTokenUri,
        String oidcJwksUri,
        String oidcUserinfoUri,
        Integer oidcClockSkewSeconds,
        Integer reauthMaxMinutes
) {

    public static final String MODE_FORMAL = "formal";
    public static final String MODE_DEV = "dev";

    public PilotProperties {
        enforcementMode = blankToDefault(enforcementMode, MODE_FORMAL);
        cookieSecure = cookieSecure == null ? Boolean.TRUE : cookieSecure;
        oidcUseDiscovery = oidcUseDiscovery == null ? Boolean.FALSE : oidcUseDiscovery;
        oidcClockSkewSeconds = oidcClockSkewSeconds == null ? 30 : oidcClockSkewSeconds;
        reauthMaxMinutes = reauthMaxMinutes == null ? 5 : reauthMaxMinutes;
    }

    /** 只有明确写作 dev 才降级，其它任何取值都按 formal 处理（含拼写错误）。 */
    public boolean isDevMode() {
        return MODE_DEV.equalsIgnoreCase(enforcementMode);
    }

    public boolean isFormalMode() {
        return !isDevMode();
    }

    public boolean isCookieSecureEnabled() {
        return Boolean.TRUE.equals(cookieSecure);
    }

    public boolean isDiscoveryEnabled() {
        return Boolean.TRUE.equals(oidcUseDiscovery);
    }

    public int clockSkewSeconds() {
        return oidcClockSkewSeconds == null ? 30 : oidcClockSkewSeconds;
    }

    public int reauthWindowMinutes() {
        return reauthMaxMinutes == null ? 5 : reauthMaxMinutes;
    }

    private static String blankToDefault(String value, String fallback) {
        if (value == null || value.isBlank()) {
            return fallback;
        }
        return value.trim();
    }

    /**
     * 仅供排障的脱敏摘要：密钥只保留是否已设置，不输出任何字符。
     */
    public String toDiagnosticSummary() {
        return "PilotProperties{mode=%s, publicBaseUrlSet=%s, cookieSecure=%s, oidcIssuerSet=%s, oidcAudienceSet=%s, oidcSecretSet=%s, discovery=%s}"
                .formatted(
                        enforcementMode,
                        !isBlank(publicBaseUrl),
                        isCookieSecureEnabled(),
                        !isBlank(oidcIssuer),
                        !isBlank(oidcAudience),
                        !isBlank(oidcSecret),
                        isDiscoveryEnabled());
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
