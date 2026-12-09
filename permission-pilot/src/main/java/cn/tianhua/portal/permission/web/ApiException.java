package cn.tianhua.portal.permission.web;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;

/**
 * 统一错误信封：{@code code} / {@code message} / {@code details}。
 *
 * <p>{@code code} 是给前端与日志用的稳定枚举；{@code message} 是人读的短句，不含内部路径、
 * 异常类名或 IdP 原文；{@code details} 只放可安全外传的补充信息，允许为空。</p>
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String code;
    private final List<Map<String, Object>> details;

    public ApiException(HttpStatus status, String code, String message) {
        this(status, code, message, List.of(), null);
    }

    public ApiException(HttpStatus status, String code, String message, List<Map<String, Object>> details) {
        this(status, code, message, details, null);
    }

    public ApiException(HttpStatus status, String code, String message, List<Map<String, Object>> details, Throwable cause) {
        super(message, cause);
        this.status = status;
        this.code = code;
        this.details = details == null ? List.of() : List.copyOf(details);
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }

    public List<Map<String, Object>> details() {
        return details;
    }

    public static ApiException authenticationRequired() {
        return new ApiException(
                HttpStatus.UNAUTHORIZED,
                ErrorCodes.AUTHENTICATION_REQUIRED,
                "Authentication is required for this endpoint.");
    }

    public static ApiException accessDenied() {
        return new ApiException(
                HttpStatus.FORBIDDEN,
                ErrorCodes.ACCESS_DENIED,
                "Access to this resource is denied.");
    }

    public static ApiException notFound() {
        return new ApiException(
                HttpStatus.NOT_FOUND,
                ErrorCodes.RESOURCE_NOT_FOUND,
                "The requested resource was not found.");
    }

    public static ApiException internal() {
        return new ApiException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                ErrorCodes.INTERNAL_ERROR,
                "The request could not be completed.");
    }
}
