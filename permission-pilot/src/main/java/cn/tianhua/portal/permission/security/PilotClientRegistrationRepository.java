package cn.tianhua.portal.permission.security;

import java.time.Clock;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;

/**
 * 单客户端注册的内存仓库：骨架只有一个 OIDC 客户端，不需要持久化注册表。
 */
public class PilotClientRegistrationRepository implements ClientRegistrationRepository {

    private final ClientRegistration registration;

    /**
     * @param registration 已装配的注册；{@code null} 表示该环境未配置 OIDC
     *                     （仅 dev 模式允许，访问登录链路的端点会在运行期报错）
     */
    public PilotClientRegistrationRepository(ClientRegistration registration) {
        this.registration = registration;
    }

    @Override
    public ClientRegistration findByRegistrationId(String registrationId) {
        if (registration == null) {
            return null;
        }
        if (registrationId == null || !PilotClientRegistrationFactory.REGISTRATION_ID.equals(registrationId)) {
            return null;
        }
        return registration;
    }

    public ClientRegistration registration() {
        return registration;
    }

    public boolean isConfigured() {
        return registration != null;
    }

    public static Clock systemClock() {
        return Clock.systemDefaultZone();
    }
}
