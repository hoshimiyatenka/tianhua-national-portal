package cn.tianhua.portal.permission.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;

/**
 * 授权请求解析器：把服务端会话里的二次确认标记翻译成 {@code max_age=0}。
 *
 * <p>关键点是**不信任客户端**：{@code reauth} 只能由 {@code AuthStartController} 校验后写进
 * 服务端会话，客户端直接传 {@code max_age=0} 或伪造参数一律无效（{@link #forceReauthentication}
 * 只接受会话标记）。</p>
 */
public class PilotAuthorizationRequestResolver implements OAuth2AuthorizationRequestResolver {

    /** 二次确认标记的请求属性名：本请求是否需要强制重新认证。 */
    public static final String ATTR_FORCE_REAUTH = "pilot.force-reauth";

    private final OAuth2AuthorizationRequestResolver delegate;

    public PilotAuthorizationRequestResolver(OAuth2AuthorizationRequestResolver delegate) {
        this.delegate = delegate;
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request) {
        OAuth2AuthorizationRequest resolved = delegate.resolve(request);
        return applyPolicies(resolved, request);
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request, String clientRegistrationId) {
        OAuth2AuthorizationRequest resolved = delegate.resolve(request, clientRegistrationId);
        return applyPolicies(resolved, request);
    }

    /**
     * 带上 {@code max_age=0}：仅在服务端会话标记存在时生效。
     *
     * @param request 原始请求（可为 {@code null}，此时原样返回）
     * @param resolved 已解析的授权请求
     * @return 注入策略后的请求
     */
    static OAuth2AuthorizationRequest applyPolicies(OAuth2AuthorizationRequest resolved, HttpServletRequest request) {
        if (resolved == null || request == null) {
            return resolved;
        }
        Object marker = request.getAttribute(ATTR_FORCE_REAUTH);
        boolean force = Boolean.TRUE.equals(marker);
        if (!force) {
            return resolved;
        }
        return OAuth2AuthorizationRequest.from(resolved)
                .attributes(attributes -> attributes.put("max_age", "0"))
                .build();
    }

    /**
     * 由 {@code AuthStartController} 调用，把「本次需要强制重新认证」写进请求属性。
     *
     * @param request 当前请求
     */
    public static void forceReauthentication(HttpServletRequest request) {
        request.setAttribute(ATTR_FORCE_REAUTH, Boolean.TRUE);
    }
}
