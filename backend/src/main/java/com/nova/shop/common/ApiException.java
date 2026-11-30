package com.nova.shop.common;

import lombok.Getter;

@Getter
public class ApiException extends RuntimeException {
    private final String code;

    public ApiException(ErrorCode ec) {
        super(ec.getDefaultMessage());
        this.code = ec.getCode();
    }

    public ApiException(ErrorCode ec, String message) {
        super(message);
        this.code = ec.getCode();
    }

    public ApiException(String code, String message) {
        super(message);
        this.code = code;
    }
}
