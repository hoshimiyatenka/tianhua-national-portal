package cn.tianhua.portal.permission.web;

import cn.tianhua.portal.permission.config.SecurityConfig;
import cn.tianhua.portal.permission.session.PortalSessionService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

/**
 * 授权发起入口：只负责把「本次要强制重新认证」写进服务端会话，然后交给 Spring Security。
 *
 * <p>接入点是 {@code SecurityConfig} 里的 {@code oauth2Login} 链路，本控制器只做
 * 前置标记，避免重复实现授权跳转。</p>
 */
@Controller
@RequestMapping("/api/v1/auth")
public class AuthStartController {

    /** 会话中保存待绑定上下文的关键字（与登录成功处理器一致）。 */
    public static final String CONTEXT_SESSION_KEY = "pilot.login.contextId";

    private final PortalSessionService sessionService;

    public AuthStartController(PortalSessionService sessionService) {
        this.sessionService = sessionService;
    }

    /**
     * 发起登录。
     *
     * <p>{@code reauth=true} 不直接透给 IdP：它先在服务端会话里打标记，
     * 由 {@code PilotAuthorizationRequestResolver} 读标记后注入 {@code max_age=0}。</p>
     *
     * @param contextId 目标访问上下文
     * @param reauth 是否需要二次确认
     * @param request 当前请求
     * @return 302 到 OIDC 授权端点
     */
    @GetMapping("/start")
    public ResponseEntity<Void> start(
            @RequestParam(name = "context_id", required = false) String contextId,
            @RequestParam(name = "reauth", required = false, defaultValue = "false") boolean reauth,
            HttpServletRequest request) {
        if (contextId != null && !contextId.isBlank()) {
            request.getSession(true).setAttribute(CONTEXT_SESSION_KEY, contextId.trim());
        }
        if (reauth) {
            sessionService.markReauth(request.getSession(true));
        }
        // 复用 Spring Security 的授权入口，避免自己拼授权 URL
        return ResponseEntity.status(HttpStatus.FOUND)
                .header("Location", "/oauth2/authorization/pilot")
                .build();
    }
}
