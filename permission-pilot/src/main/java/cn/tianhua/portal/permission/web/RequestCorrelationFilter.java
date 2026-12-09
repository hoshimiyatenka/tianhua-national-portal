package cn.tianhua.portal.permission.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * 请求链路标识：透传调用方带来的 {@code X-Correlation-Id}，缺失或格式不合法时生成新的。
 *
 * <p>只接受长度与字符集受限的可信值，避免把任意字符串写进响应头、日志与审计列
 * （审计表的 {@code correlation_id} 是 {@code VARCHAR(64)}）。</p>
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestCorrelationFilter extends OncePerRequestFilter {

    public static final String HEADER = "X-Correlation-Id";
    public static final String MDC_KEY = "correlationId";

    /** 与 audit_event.correlation_id 的列宽一致，且只允许安全字符。 */
    private static final Pattern ALLOWED = Pattern.compile("^[A-Za-z0-9._:-]{8,64}$");

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String correlationId = resolve(request.getHeader(HEADER));
        MDC.put(MDC_KEY, correlationId);
        response.setHeader(HEADER, correlationId);
        try {
            chain.doFilter(request, response);
        } finally {
            MDC.remove(MDC_KEY);
        }
    }

    /** 纯函数，便于单测：合法值原样返回，否则一律新建。 */
    public static String resolve(String candidate) {
        if (candidate != null && ALLOWED.matcher(candidate).matches()) {
            return candidate;
        }
        return generate();
    }

    public static String generate() {
        return UUID.randomUUID().toString();
    }

    /** 供异常处理与审计写入复用当前请求的链路标识（缺失时现生成一个）。 */
    public static String currentOrGenerate() {
        String current = MDC.get(MDC_KEY);
        return current == null || current.isBlank() ? generate() : current;
    }
}
