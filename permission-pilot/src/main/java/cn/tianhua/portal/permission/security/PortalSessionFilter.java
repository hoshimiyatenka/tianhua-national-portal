package cn.tianhua.portal.permission.security;

import cn.tianhua.portal.permission.session.PortalSessionService;
import cn.tianhua.portal.permission.session.PortalSessionSnapshot;
import cn.tianhua.portal.permission.web.ApiException;
import cn.tianhua.portal.permission.web.ErrorCodes;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * 会话复核过滤器：对受保护路径每个请求都回查账号状态与 auth_epoch。
 *
 * <p>放在 Security 过滤器链内、授权判定之前：这样「认证过了但账号已停用」的请求
 * 会在进入控制器前就被拦下，而不是先执行业务逻辑再回滚。</p>
 */
public class PortalSessionFilter extends OncePerRequestFilter {

    /** 免复核路径：健康检查与授权发起本身不需要既有会话。 */
    private static final String[] PUBLIC_PATHS = {
            "/api/v1/health",
            "/api/v1/auth/start",
            // 回调路径与 SecurityConfig.REDIRECT_PATH 保持同一口径，避免两处各自维护
            cn.tianhua.portal.permission.config.SecurityConfig.REDIRECT_PATH,
            "/error"
    };

    private final PortalSessionService sessionService;

    public PortalSessionFilter(PortalSessionService sessionService) {
        this.sessionService = sessionService;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        for (String allowed : PUBLIC_PATHS) {
            if (path.equals(allowed) || path.startsWith(allowed + "/")) {
                return true;
            }
        }
        return false;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        try {
            PortalSessionSnapshot snapshot = sessionService.require(request.getSession(false));
            request.setAttribute(PortalSessionService.ATTR_SESSION, snapshot);
        } catch (ApiException rejected) {
            writeError(response, rejected);
            return;
        }
        chain.doFilter(request, response);
    }

    private static void writeError(HttpServletResponse response, ApiException exception) throws IOException {
        response.setStatus(exception.status().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(
                "{\"code\":\"" + exception.code() + "\",\"message\":\"" + exception.getMessage()
                        + "\",\"details\":[],\"correlationId\":\""
                        + cn.tianhua.portal.permission.web.RequestCorrelationFilter.currentOrGenerate() + "\"}");
    }

    /** 便于测试：受保护路径判定。 */
    public static boolean isProtected(String path) {
        for (String allowed : PUBLIC_PATHS) {
            if (path.equals(allowed) || path.startsWith(allowed + "/")) {
                return false;
            }
        }
        return true;
    }

    static HttpStatus statusOf(ApiException exception) {
        return exception.status();
    }
}
