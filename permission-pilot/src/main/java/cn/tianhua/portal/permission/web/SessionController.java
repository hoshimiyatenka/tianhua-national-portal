package cn.tianhua.portal.permission.web;

import cn.tianhua.portal.permission.session.PortalSessionService;
import cn.tianhua.portal.permission.session.PortalSessionSnapshot;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 会话接口：当前身份与登出。
 *
 * <p>登出销毁共享会话并清除 Cookie；会话是 Spring Session JDBC 存储的，
 * 因此销毁会同步删掉 {@code SPRING_SESSION} 行，其他节点上的同会话立即失效。</p>
 */
@RestController
@RequestMapping("/api/v1/session")
public class SessionController {

    private final PortalSessionService sessionService;

    public SessionController(PortalSessionService sessionService) {
        this.sessionService = sessionService;
    }

    /**
     * 当前会话身份。
     *
     * @param request 当前请求
     * @return 会话摘要
     */
    @GetMapping(value = "/me", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> me(HttpServletRequest request) {
        PortalSessionSnapshot snapshot = sessionService.require(request.getSession(false));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("authenticated", true);
        body.put("accountId", snapshot.accountId());
        body.put("personId", snapshot.personId());
        body.put("contextId", snapshot.contextId());
        body.put("authEpoch", snapshot.authEpoch());
        return ResponseEntity.ok(body);
    }

    /**
     * 登出：需要已认证会话 + CSRF 令牌（由 Security 过滤器链先行校验）。
     *
     * @param request 当前请求
     * @return 固定结果
     */
    @PostMapping(value = "/logout", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            sessionService.invalidate(session);
        }
        return ResponseEntity.ok(Map.of("loggedOut", true));
    }
}
