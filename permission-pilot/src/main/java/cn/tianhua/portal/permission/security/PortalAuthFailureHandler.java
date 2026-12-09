package cn.tianhua.portal.permission.security;

import cn.tianhua.portal.permission.web.ErrorCodes;
import cn.tianhua.portal.permission.web.RequestCorrelationFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;

/**
 * 登录失败处理器：401 JSON、清空安全上下文、保留已建立的合法门户会话。
 *
 * <p>两个刻意的取舍：</p>
 * <ul>
 *   <li><b>不销毁会话</b>：失败通常来自一次新的登录尝试，不该把用户此前已通过认证的会话
 *       连带清掉；真正需要失效的路径是 {@link PortalSessionService#invalidate}；</li>
 *   <li><b>不回显 IdP 的 {@code error_description}</b>：该字段由外部系统提供，
 *       可能包含内部细节或注入载荷，因此响应体固定为通用文案，原始信息只进服务端日志。</li>
 * </ul>
 */
public class PortalAuthFailureHandler implements AuthenticationFailureHandler {

    private static final org.slf4j.Logger LOG =
            org.slf4j.LoggerFactory.getLogger(PortalAuthFailureHandler.class);

    @Override
    public void onAuthenticationFailure(
            HttpServletRequest request, HttpServletResponse response, AuthenticationException exception)
            throws IOException {
        // 只清上下文，不动 session：已建立的合法会话要保留
        SecurityContextHolder.clearContext();

        // 原始原因只落日志，且只记异常类型，不拼 IdP 原文
        LOG.warn("OIDC authentication failed: {} correlationId={}",
                exception.getClass().getSimpleName(), RequestCorrelationFilter.currentOrGenerate());

        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.setHeader(RequestCorrelationFilter.HEADER, RequestCorrelationFilter.currentOrGenerate());
        response.getWriter().write(envelopeBody());
    }

    /**
     * 失败响应体。固定文案，不含 {@code error_description} 或异常消息。
     *
     * @return JSON 字符串
     */
    public static String envelopeBody() {
        return "{\"code\":\"" + ErrorCodes.AUTHENTICATION_REQUIRED
                + "\",\"message\":\"Authentication could not be completed.\""
                + ",\"details\":[],\"correlationId\":\"" + RequestCorrelationFilter.currentOrGenerate() + "\"}";
    }
}
