package cn.tianhua.portal.permission.config;

import java.util.List;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.EnumerablePropertySource;
import org.springframework.core.env.PropertySource;

/**
 * 启动防误配守卫：在 Spring 上下文创建之前读取环境并校验，违规直接拒绝启动。
 *
 * <p>放在 {@link EnvironmentPostProcessor} 阶段的原因：此时数据源尚未连接，
 * 误配不会跑出一个「连上库但权限模型不成立」的半成品进程。错误信息只汇总变量名与规则，
 * 不打印任何人读值。</p>
 */
public class PilotStartupGuard implements EnvironmentPostProcessor, Ordered {

    static final String ENFORCEMENT_MODE_KEY = "PILOT_ENFORCEMENT_MODE";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        PilotProperties properties = readProperties(environment);
        PilotStartupValidator.Result result = PilotStartupValidator.validate(properties);
        if (!result.ok()) {
            throw new IllegalStateException(buildMessage(result.violations()));
        }
    }

    /** 违规汇总成一条消息，逐条列名，便于一次改完。 */
    static String buildMessage(List<String> violations) {
        StringBuilder builder = new StringBuilder()
                .append("权限系统启动被拒绝：pilot 配置不满足 formal 模式要求（")
                .append(violations.size())
                .append(" 项）。");
        for (String violation : violations) {
            builder.append(System.lineSeparator()).append("  - ").append(violation);
        }
        builder.append(System.lineSeparator()).append("如确为本地联调，请显式设置 ")
                .append(ENFORCEMENT_MODE_KEY)
                .append("=dev。");
        return builder.toString();
    }

    /**
     * 从 Environment 读取 pilot 配置。这里刻意只认环境变量与已注册的属性源，
     * 保持与 {@code PilotProperties} 的绑定规则一致（不做前缀宽松匹配）。
     */
    static PilotProperties readProperties(ConfigurableEnvironment environment) {
        String prefix = "PILOT";
        return new PilotProperties(
                value(environment, prefix + "_ENFORCEMENT_MODE"),
                value(environment, prefix + "_PUBLIC_BASE_URL"),
                boolValue(environment, prefix + "_COOKIE_SECURE"),
                value(environment, prefix + "_OIDC_ISSUER"),
                value(environment, prefix + "_OIDC_AUDIENCE"),
                value(environment, prefix + "_OIDC_SECRET"),
                boolValue(environment, prefix + "_OIDC_USE_DISCOVERY"),
                value(environment, prefix + "_OIDC_AUTHORIZATION_URI"),
                value(environment, prefix + "_OIDC_TOKEN_URI"),
                value(environment, prefix + "_OIDC_JWKS_URI"),
                value(environment, prefix + "_OIDC_USERINFO_URI"),
                intValue(environment, prefix + "_OIDC_CLOCK_SKEW_SECONDS"),
                intValue(environment, prefix + "_REAUTH_MAX_MINUTES"));
    }

    private static String value(ConfigurableEnvironment environment, String key) {
        String direct = environment.getProperty(key);
        if (direct != null) {
            return direct;
        }
        // 兼容通过系统属性/测试属性源注入的同名键
        for (PropertySource<?> source : environment.getPropertySources()) {
            if (!(source instanceof EnumerablePropertySource<?> enumerable)) {
                continue;
            }
            for (String name : enumerable.getPropertyNames()) {
                if (name.equalsIgnoreCase(key)) {
                    Object raw = enumerable.getProperty(name);
                    return raw == null ? null : raw.toString();
                }
            }
        }
        return null;
    }

    private static Boolean boolValue(ConfigurableEnvironment environment, String key) {
        String raw = value(environment, key);
        return raw == null || raw.isBlank() ? null : Boolean.valueOf(raw.trim());
    }

    private static Integer intValue(ConfigurableEnvironment environment, String key) {
        String raw = value(environment, key);
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return Integer.valueOf(raw.trim());
        } catch (NumberFormatException ignored) {
            // 非法数值由 PilotProperties 的默认值兜底，不在此处放大成启动失败
            return null;
        }
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 10;
    }
}
