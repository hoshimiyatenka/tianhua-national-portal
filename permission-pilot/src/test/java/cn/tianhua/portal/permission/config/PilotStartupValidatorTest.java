package cn.tianhua.portal.permission.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/**
 * 启动防误配校验的纯函数测试：不启动 Spring、不连库、不联网。
 */
class PilotStartupValidatorTest {

    private static PilotProperties formal(
            String publicBaseUrl, String issuer, String audience, String secret,
            String authUri, String tokenUri, String jwksUri, String userinfoUri, boolean cookieSecure) {
        return new PilotProperties(PilotProperties.MODE_FORMAL, publicBaseUrl, cookieSecure,
                issuer, audience, secret, false,
                authUri, tokenUri, jwksUri, userinfoUri, 30, 5);
    }

    private static PilotProperties completeFormal() {
        return formal("https://pilot.example.gov", "https://idp.example.gov/realms/portal",
                "permission-pilot", "s3cr3t-value",
                "https://idp.example.gov/auth", "https://idp.example.gov/token",
                "https://idp.example.gov/certs", "https://idp.example.gov/userinfo", true);
    }

    @Nested
    @DisplayName("formal 模式")
    class FormalMode {

        @Test
        @DisplayName("配置齐全时通过")
        void completeConfigurationPasses() {
            PilotStartupValidator.Result result = PilotStartupValidator.validate(completeFormal());
            assertThat(result.ok()).isTrue();
            assertThat(result.violations()).isEmpty();
        }

        @Test
        @DisplayName("缺 OIDC secret 时拒绝，且原因只提变量名")
        void missingSecretIsRejected() {
            PilotProperties properties = new PilotProperties(PilotProperties.MODE_FORMAL,
                    "https://pilot.example.gov", true,
                    "https://idp.example.gov/realms/portal", "permission-pilot", "  ", false,
                    "https://idp.example.gov/auth", "https://idp.example.gov/token",
                    "https://idp.example.gov/certs", null, 30, 5);
            PilotStartupValidator.Result result = PilotStartupValidator.validate(properties);
            assertThat(result.ok()).isFalse();
            assertThat(result.violations()).contains("PILOT_OIDC_SECRET 未设置");
        }

        @Test
        @DisplayName("cookie-secure=true 但基址是 http 时拒绝")
        void insecureBaseUrlWithSecureCookieIsRejected() {
            PilotProperties properties = new PilotProperties(PilotProperties.MODE_FORMAL,
                    "http://pilot.example.gov", true,
                    "https://idp.example.gov/realms/portal", "permission-pilot", "secret", false,
                    "https://idp.example.gov/auth", "https://idp.example.gov/token",
                    "https://idp.example.gov/certs", null, 30, 5);
            PilotStartupValidator.Result result = PilotStartupValidator.validate(properties);
            assertThat(result.ok()).isFalse();
            assertThat(result.violations())
                    .anyMatch(v -> v.contains("PILOT_PUBLIC_BASE_URL 必须以 https:// 开头"));
        }

        @Test
        @DisplayName("基址不是绝对 URL 时拒绝")
        void relativeBaseUrlIsRejected() {
            PilotProperties properties = formal("/pilot", "https://idp.example.gov", "aud", "secret",
                    "https://idp.example.gov/auth", "https://idp.example.gov/token",
                    "https://idp.example.gov/certs", null, true);
            PilotStartupValidator.Result result = PilotStartupValidator.validate(properties);
            assertThat(result.ok()).isFalse();
            assertThat(result.violations()).contains("PILOT_PUBLIC_BASE_URL 必须是绝对 http(s) URL");
        }

        @Test
        @DisplayName("不用 discovery 时缺端点会逐项列出")
        void missingEndpointsAreListed() {
            PilotProperties properties = new PilotProperties(PilotProperties.MODE_FORMAL,
                    "https://pilot.example.gov", true,
                    "https://idp.example.gov", "aud", "secret", false,
                    null, "not-a-url", null, null, 30, 5);
            PilotStartupValidator.Result result = PilotStartupValidator.validate(properties);
            assertThat(result.violations())
                    .contains("PILOT_OIDC_AUTHORIZATION_URI 未设置")
                    .contains("PILOT_OIDC_TOKEN_URI 必须是绝对 http(s) URL")
                    .contains("PILOT_OIDC_JWKS_URI 未设置");
        }

        @Test
        @DisplayName("多个问题一次汇总，不逐条中断")
        void violationsAreAggregated() {
            PilotProperties properties = new PilotProperties(PilotProperties.MODE_FORMAL,
                    null, true, null, null, null, false, null, null, null, null, 30, 5);
            PilotStartupValidator.Result result = PilotStartupValidator.validate(properties);
            assertThat(result.violations()).hasSizeGreaterThanOrEqualTo(6);
        }

        @Test
        @DisplayName("时钟偏差超出合理区间时拒绝")
        void unreasonableClockSkewIsRejected() {
            PilotProperties properties = new PilotProperties(PilotProperties.MODE_FORMAL,
                    "https://pilot.example.gov", true, "https://idp.example.gov", "aud", "secret", false,
                    "https://idp.example.gov/auth", "https://idp.example.gov/token",
                    "https://idp.example.gov/certs", null, 301, 5);
            assertThat(PilotStartupValidator.validate(properties).violations())
                    .contains("PILOT_OIDC_CLOCK_SKEW_SECONDS 必须介于 0 与 300 之间");
        }

        @Test
        @DisplayName("二次确认窗口为 0 时拒绝")
        void zeroReauthWindowIsRejected() {
            PilotProperties properties = new PilotProperties(PilotProperties.MODE_FORMAL,
                    "https://pilot.example.gov", true, "https://idp.example.gov", "aud", "secret", false,
                    "https://idp.example.gov/auth", "https://idp.example.gov/token",
                    "https://idp.example.gov/certs", null, 30, 0);
            assertThat(PilotStartupValidator.validate(properties).violations())
                    .contains("PILOT_REAUTH_MAX_MINUTES 必须大于 0");
        }
    }

    @Nested
    @DisplayName("dev 模式")
    class DevMode {

        @Test
        @DisplayName("允许缺少 OIDC 配置")
        void missingOidcIsAllowed() {
            PilotProperties properties = new PilotProperties(PilotProperties.MODE_DEV,
                    "http://127.0.0.1:8080", false,
                    null, null, null, false, null, null, null, null, 30, 5);
            assertThat(PilotStartupValidator.validate(properties).ok()).isTrue();
        }

        @Test
        @DisplayName("仍会拦截写法错误的基址")
        void malformedBaseUrlStillRejected() {
            PilotProperties properties = new PilotProperties(PilotProperties.MODE_DEV,
                    "not a url", false, null, null, null, false, null, null, null, null, 30, 5);
            assertThat(PilotStartupValidator.validate(properties).violations())
                    .contains("PILOT_PUBLIC_BASE_URL 必须是绝对 http(s) URL");
        }
    }

    @Nested
    @DisplayName("模式解析")
    class ModeResolution {

        @Test
        @DisplayName("任何非 dev 取值都按 formal 处理")
        void unknownModeFallsBackToFormal() {
            PilotProperties properties = new PilotProperties("DEV-TYPO", "https://a.example.gov", true,
                    null, null, null, false, null, null, null, null, 30, 5);
            assertThat(properties.isDevMode()).isFalse();
            assertThat(properties.isFormalMode()).isTrue();
        }

        @Test
        @DisplayName("空值回落到 formal")
        void blankModeFallsBackToFormal() {
            PilotProperties properties = new PilotProperties("  ", null, null, null, null, null,
                    null, null, null, null, null, null, null);
            assertThat(properties.enforcementMode()).isEqualTo(PilotProperties.MODE_FORMAL);
            assertThat(properties.isCookieSecureEnabled()).isTrue();
            assertThat(properties.clockSkewSeconds()).isEqualTo(30);
            assertThat(properties.reauthWindowMinutes()).isEqualTo(5);
        }
    }

    @Nested
    @DisplayName("URL 判定")
    class UrlDetection {

        @Test
        @DisplayName("只接受绝对 http(s)")
        void onlyAbsoluteHttpIsAccepted() {
            assertThat(PilotStartupValidator.isAbsoluteHttpUrl("https://a.example.gov")).isTrue();
            assertThat(PilotStartupValidator.isAbsoluteHttpUrl("http://a.example.gov:8080/x")).isTrue();
            assertThat(PilotStartupValidator.isAbsoluteHttpUrl("ftp://a.example.gov")).isFalse();
            assertThat(PilotStartupValidator.isAbsoluteHttpUrl("//a.example.gov")).isFalse();
            assertThat(PilotStartupValidator.isAbsoluteHttpUrl("")).isFalse();
            assertThat(PilotStartupValidator.isAbsoluteHttpUrl(null)).isFalse();
        }
    }

    @Test
    @DisplayName("空配置对象直接拒绝")
    void nullPropertiesIsRejected() {
        PilotStartupValidator.Result result = PilotStartupValidator.validate(null);
        assertThat(result.ok()).isFalse();
        assertThat(result.violations()).containsExactly("pilot 配置缺失，无法启动");
    }

    @Test
    @DisplayName("排障摘要不含密钥原文")
    void diagnosticSummaryDoesNotLeakSecret() {
        PilotProperties properties = completeFormal();
        String summary = properties.toDiagnosticSummary();
        assertThat(summary).doesNotContain("s3cr3t-value");
        assertThat(summary).contains("oidcSecretSet=true");
    }

    private static List<String> ignored() {
        return List.of();
    }
}
