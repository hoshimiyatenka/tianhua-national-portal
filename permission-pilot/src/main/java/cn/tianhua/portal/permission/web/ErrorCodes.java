package cn.tianhua.portal.permission.web;

/**
 * 错误码常量：前端与日志依赖这些字符串，改名视为不兼容变更。
 */
public final class ErrorCodes {

    public static final String AUTHENTICATION_REQUIRED = "AUTHENTICATION_REQUIRED";
    public static final String ACCESS_DENIED = "ACCESS_DENIED";
    public static final String CSRF_TOKEN_INVALID = "CSRF_TOKEN_INVALID";
    public static final String RESOURCE_NOT_FOUND = "RESOURCE_NOT_FOUND";
    public static final String METHOD_NOT_ALLOWED = "METHOD_NOT_ALLOWED";
    public static final String VALIDATION_FAILED = "VALIDATION_FAILED";
    public static final String CONTEXT_NOT_PERMITTED = "CONTEXT_NOT_PERMITTED";
    public static final String ACCOUNT_NOT_ACTIVE = "ACCOUNT_NOT_ACTIVE";
    public static final String AUTH_EPOCH_STALE = "AUTH_EPOCH_STALE";
    public static final String REAUTH_REQUIRED = "REAUTH_REQUIRED";
    public static final String INTERNAL_ERROR = "INTERNAL_ERROR";

    private ErrorCodes() {
    }
}
