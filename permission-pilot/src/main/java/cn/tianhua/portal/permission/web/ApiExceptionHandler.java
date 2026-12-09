package cn.tianhua.portal.permission.web;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * 统一异常出口：任何未捕获异常都收敛成 {@code code/message/details} 信封。
 *
 * <p>刻意不把异常消息原文透出：Spring 的异常消息常含内部类名与路径。
 * 内部错误只记录到日志，响应体固定为通用文案。</p>
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, Object>> handleApiException(ApiException exception, HttpServletRequest request) {
        return envelope(exception.status(), exception.code(), exception.getMessage(), exception.details(), request);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleUnexpected(Exception exception, HttpServletRequest request) {
        // 由框架自身的日志设施记录堆栈；响应体不含任何异常细节
        org.slf4j.LoggerFactory.getLogger(ApiExceptionHandler.class)
                .error("Unhandled exception for {}", request.getRequestURI(), exception);
        ApiException fallback = ApiException.internal();
        return envelope(fallback.status(), fallback.code(), fallback.getMessage(), List.of(), request);
    }

    private ResponseEntity<Map<String, Object>> envelope(
            HttpStatus status,
            String code,
            String message,
            List<Map<String, Object>> details,
            HttpServletRequest request) {
        Map<String, Object> body = Map.of(
                "code", code,
                "message", message,
                "details", details,
                "correlationId", RequestCorrelationFilter.currentOrGenerate());
        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_JSON)
                .header(RequestCorrelationFilter.HEADER, RequestCorrelationFilter.currentOrGenerate())
                .body(body);
    }
}
