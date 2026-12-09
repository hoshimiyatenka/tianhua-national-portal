package cn.tianhua.portal.permission.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;

/**
 * 启动守卫测试：验证会拒绝哪些配置、错误信息里不出现敏感值。
 */
class PilotStartupGuardTest {

    private static StandardEnvironment environment(Map<String, Object> values) {
        StandardEnvironment environment = new StandardEnvironment();
        environment.getPropertySources().addFirst(new MapPropertySource("test-values", values));
        return environment;
    }

    private static Map<String, Object> formalValues() {
        Map<String, Object> values = new HashMap<>();
        values.put("PILOT_ENFORCEMENT_MODE", "formal");
        values.put("PILOT_PUBLIC_BASE_URL", "https://pilot.example.gov");
        values.put("PILOT_COOKIE_SECURE", "true");
        values.put("PILOT_OIDC_ISSUER", "https://idp.example.gov/realms/portal");
        values.put("PILOT_OIDC_AUDIENCE", "permission-pilot");
        values.put("PILOT_OIDC_SECRET", "top-secret-do-not-log");
        values.put("PILOT_OIDC_USE_DISCOVERY", "false");
        values.put("PILOT_OIDC_AUTHORIZATION_URI", "https://idp.example.gov/auth");
        values.put("PILOT_OIDC_TOKEN_URI", "https://idp.example.gov/token");
        values.put("PILOT_OIDC_JWKS_URI", "https://idp.example.gov/certs");
        return values;
    }

    @Test
    @DisplayName("配置齐全时守卫放行")
    void completeConfigurationPasses() {
        StandardEnvironment environment = environment(formalValues());
        PilotStartupGuard guard = new PilotStartupGuard();
        guard.postProcessEnvironment(environment, new SpringApplication());
        PilotProperties properties = PilotStartupGuard.readProperties(environment);
        assertThat(PilotStartupValidator.validate(properties).ok()).isTrue();
    }

    @Test
    @DisplayName("缺 secret 时抛出并说明原因")
    void missingSecretThrows() {
        Map<String, Object> values = formalValues();
        values.remove("PILOT_OIDC_SECRET");
        StandardEnvironment environment = environment(values);
        PilotStartupGuard guard = new PilotStartupGuard();
        assertThatThrownBy(() -> guard.postProcessEnvironment(environment, new SpringApplication()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("PILOT_OIDC_SECRET 未设置")
                .hasMessageContaining("PILOT_ENFORCEMENT_MODE=dev");
    }

    @Test
    @DisplayName("http 基址 + secure cookie 时抛出")
    void insecureBaseUrlThrows() {
        Map<String, Object> values = formalValues();
        values.put("PILOT_PUBLIC_BASE_URL", "http://pilot.example.gov");
        StandardEnvironment environment = environment(values);
        PilotStartupGuard guard = new PilotStartupGuard();
        assertThatThrownBy(() -> guard.postProcessEnvironment(environment, new SpringApplication()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("https://");
    }

    @Test
    @DisplayName("拒绝信息绝不回显密钥原文")
    void rejectionMessageNeverLeaksSecretValues() {
        Map<String, Object> values = formalValues();
        // 让多个项违规，确认汇总信息里仍不出现任何值
        values.put("PILOT_PUBLIC_BASE_URL", "http://pilot.example.gov");
        values.put("PILOT_OIDC_AUDIENCE", "");
        StandardEnvironment environment = environment(values);
        PilotStartupGuard guard = new PilotStartupGuard();
        assertThatThrownBy(() -> guard.postProcessEnvironment(environment, new SpringApplication()))
                .isInstanceOf(IllegalStateException.class)
                .satisfies(error -> {
                    String message = error.getMessage();
                    assertThat(message).doesNotContain("top-secret-do-not-log");
                    assertThat(message).doesNotContain("https://idp.example.gov/realms/portal");
                });
    }

    @Test
    @DisplayName("消息按条列出全部原因")
    void messageEnumeratesAllViolations() {
        String message = PilotStartupGuard.buildMessage(
                java.util.List.of("PILOT_OIDC_ISSUER 未设置", "PILOT_PUBLIC_BASE_URL 必须是绝对 http(s) URL"));
        assertThat(message).contains("2 项")
                .contains("  - PILOT_OIDC_ISSUER 未设置")
                .contains("  - PILOT_PUBLIC_BASE_URL 必须是绝对 http(s) URL");
    }

    @Test
    @DisplayName("dev 模式不阻断启动")
    void devModeDoesNotBlock() {
        Map<String, Object> values = new HashMap<>();
        values.put("PILOT_ENFORCEMENT_MODE", "dev");
        values.put("PILOT_PUBLIC_BASE_URL", "http://127.0.0.1:8080");
        values.put("PILOT_COOKIE_SECURE", "false");
        StandardEnvironment environment = environment(values);
        PilotStartupGuard guard = new PilotStartupGuard();
        guard.postProcessEnvironment(environment, new SpringApplication());
        assertThat(true).isTrue();
    }

    @Test
    @DisplayName("非法数值不放大成启动失败")
    void malformedNumberFallsBackToDefault() {
        Map<String, Object> values = formalValues();
        values.put("PILOT_OIDC_CLOCK_SKEW_SECONDS", "not-a-number");
        StandardEnvironment environment = environment(values);
        PilotProperties properties = PilotStartupGuard.readProperties(environment);
        assertThat(properties.clockSkewSeconds()).isEqualTo(30);
    }
}
