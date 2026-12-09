package cn.tianhua.portal.permission.config;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.List;

/**
 * 启动期防误配校验（纯函数，无 Spring 依赖，便于单测）。
 *
 * <p>只负责「能不能启动」，不负责「怎么连」：所有原因一次性汇总返回，
 * 且**绝不回显变量值**——错误信息里只出现变量名与规则，避免把密钥落进日志。</p>
 */
public final class PilotStartupValidator {

    /** 校验结果：违规原因列表；为空表示可以启动。 */
    public record Result(List<String> violations) {
        public Result {
            violations = List.copyOf(violations);
        }

        public boolean ok() {
            return violations.isEmpty();
        }
    }

    private PilotStartupValidator() {
    }

    /**
     * 按运行模式校验配置。
     *
     * @param properties 待校验配置
     * @return 汇总后的违规原因；{@code dev} 模式恒为空
     */
    public static Result validate(PilotProperties properties) {
        List<String> violations = new ArrayList<>();
        if (properties == null) {
            return new Result(List.of("pilot 配置缺失，无法启动"));
        }
        // dev 模式是显式降级，不阻断启动；但仍不允许把明显错误的 URL 当成正式配置
        if (properties.isDevMode()) {
            if (!isBlank(properties.publicBaseUrl()) && !isAbsoluteHttpUrl(properties.publicBaseUrl())) {
                violations.add("PILOT_PUBLIC_BASE_URL 必须是绝对 http(s) URL");
            }
            return new Result(violations);
        }

        requireAbsoluteUrl(violations, "PILOT_PUBLIC_BASE_URL", properties.publicBaseUrl());
        requireAbsoluteUrl(violations, "PILOT_OIDC_ISSUER", properties.oidcIssuer());
        requirePresent(violations, "PILOT_OIDC_AUDIENCE", properties.oidcAudience());
        requirePresent(violations, "PILOT_OIDC_SECRET", properties.oidcSecret());

        // cookie-secure 与基址必须自洽：否则 Cookie 永远发不出去，或被明文回传
        String baseUrl = properties.publicBaseUrl();
        if (properties.isCookieSecureEnabled()
                && !isBlank(baseUrl)
                && isAbsoluteHttpUrl(baseUrl)
                && !"https".equalsIgnoreCase(URI.create(baseUrl.trim()).getScheme())) {
            violations.add("PILOT_COOKIE_SECURE=true 时 PILOT_PUBLIC_BASE_URL 必须以 https:// 开头");
        }

        // 不用 discovery 时，四个端点必须能显式装配出来
        if (!properties.isDiscoveryEnabled()) {
            requireAbsoluteUrl(violations, "PILOT_OIDC_AUTHORIZATION_URI", properties.oidcAuthorizationUri());
            requireAbsoluteUrl(violations, "PILOT_OIDC_TOKEN_URI", properties.oidcTokenUri());
            requireAbsoluteUrl(violations, "PILOT_OIDC_JWKS_URI", properties.oidcJwksUri());
            // userinfo 允许为空：仅 id_token 场景不需要它
            if (!isBlank(properties.oidcUserinfoUri()) && !isAbsoluteHttpUrl(properties.oidcUserinfoUri())) {
                violations.add("PILOT_OIDC_USERINFO_URI 必须是绝对 http(s) URL");
            }
        }

        if (properties.clockSkewSeconds() < 0 || properties.clockSkewSeconds() > 300) {
            violations.add("PILOT_OIDC_CLOCK_SKEW_SECONDS 必须介于 0 与 300 之间");
        }
        if (properties.reauthWindowMinutes() <= 0) {
            violations.add("PILOT_REAUTH_MAX_MINUTES 必须大于 0");
        }
        return new Result(violations);
    }

    private static void requirePresent(List<String> violations, String name, String value) {
        if (isBlank(value)) {
            violations.add(name + " 未设置");
        }
    }

    private static void requireAbsoluteUrl(List<String> violations, String name, String value) {
        if (isBlank(value)) {
            violations.add(name + " 未设置");
            return;
        }
        if (!isAbsoluteHttpUrl(value)) {
            violations.add(name + " 必须是绝对 http(s) URL");
        }
    }

    /** 绝对 URL 判定：必须有 scheme 与 host，且 scheme 只能是 http/https。 */
    public static boolean isAbsoluteHttpUrl(String value) {
        if (isBlank(value)) {
            return false;
        }
        try {
            URI uri = new URI(value.trim());
            if (!uri.isAbsolute() || uri.getHost() == null || uri.getHost().isBlank()) {
                return false;
            }
            String scheme = uri.getScheme();
            return scheme != null && ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme));
        } catch (URISyntaxException invalid) {
            return false;
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
