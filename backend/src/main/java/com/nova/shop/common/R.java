package com.nova.shop.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

import java.io.Serializable;

/**
 * 统一响应信封，严格对齐前端：
 *   成功 { data, request_id }
 *   失败 { error: { code, message }, request_id }
 * data 与 error 互斥（@JsonInclude NON_NULL 保证不出现 null 字段）。
 */
@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
public class R<T> implements Serializable {
    private T data;
    private ErrorBody error;
    private String request_id;

    public static <T> R<T> ok(T data) {
        R<T> r = new R<>();
        r.setData(data);
        r.setRequest_id(RequestContext.get());
        return r;
    }

    public static <T> R<T> fail(String code, String message) {
        R<T> r = new R<>();
        r.setError(new ErrorBody(code, message));
        r.setRequest_id(RequestContext.get());
        return r;
    }

    public static <T> R<T> fail(ErrorCode ec) {
        return fail(ec.getCode(), ec.getDefaultMessage());
    }

    public static <T> R<T> fail(ErrorCode ec, String message) {
        return fail(ec.getCode(), message);
    }

    @Data
    public static class ErrorBody implements Serializable {
        private final String code;
        private final String message;
        public ErrorBody(String code, String message) {
            this.code = code;
            this.message = message;
        }
    }
}
