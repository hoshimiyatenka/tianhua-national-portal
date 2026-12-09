package cn.tianhua.portal.permission;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * 权限系统骨架启动类。
 *
 * <p>Phase 1 只装配认证/会话底座与三个最小骨架接口；业务授权、工作流与审计写路径
 * 留到下一阶段接入。启动前的防误配由 {@code PilotStartupGuard} 在
 * {@code EnvironmentPostProcessor} 阶段完成，因此本类不需要额外的校验逻辑。</p>
 */
@SpringBootApplication
@ConfigurationPropertiesScan
public class PermissionPilotApplication {

    public static void main(String[] args) {
        SpringApplication.run(PermissionPilotApplication.class, args);
    }
}
