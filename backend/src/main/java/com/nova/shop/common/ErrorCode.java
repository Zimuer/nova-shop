package com.nova.shop.common;

import lombok.Getter;

/** 对外错误码枚举：与 backend/API-CONTRACT.md 保持一致。 */
@Getter
public enum ErrorCode {
    NOT_FOUND("NOT_FOUND", "资源不存在"),
    NOT_ORDERABLE("NOT_ORDERABLE", "该商品暂时不可下单"),
    METHOD_UNAVAILABLE("METHOD_UNAVAILABLE", "该支付渠道暂时维护中"),
    INVALID_METHOD("INVALID_METHOD", "不支持的支付方式"),
    PRICE_CHANGED("PRICE_CHANGED", "价格已变动，请刷新页面后重试"),
    INVALID_EMAIL("INVALID_EMAIL", "请填写有效的联系邮箱"),
    INVALID_ACCOUNT("INVALID_ACCOUNT", "请填写有效的账号注册邮箱"),
    INVALID_TICKET("INVALID_TICKET", "请填写联系方式与需求描述"),
    FORBIDDEN("FORBIDDEN", "访问凭据无效"),
    SIGN_INVALID("SIGN_INVALID", "支付回调验签失败"),
    IDEMPOTENT_CONFLICT("IDEMPOTENT_CONFLICT", "重复的回调通知"),
    AMOUNT_MISMATCH("AMOUNT_MISMATCH", "支付金额与订单不一致"),
    // 认证与权限
    UNAUTHORIZED("UNAUTHORIZED", "请先登录"),
    BAD_CREDENTIALS("BAD_CREDENTIALS", "邮箱或密码错误"),
    EMAIL_EXISTS("EMAIL_EXISTS", "该邮箱已注册"),
    USER_DISABLED("USER_DISABLED", "账号已被禁用"),
    WEAK_PASSWORD("WEAK_PASSWORD", "密码长度至少 8 位"),
    CAPTCHA_INVALID("CAPTCHA_INVALID", "验证码错误或已失效"),
    COUPON_INVALID("COUPON_INVALID", "优惠券不可用"),
    ADMIN_REQUIRED("ADMIN_REQUIRED", "需要管理员权限"),
    // 管理后台
    INVALID_PARAM("INVALID_PARAM", "请求参数有误"),
    DUPLICATE_KEY("DUPLICATE_KEY", "标识已存在"),
    // 支付
    PAY_UNSUPPORTED("PAY_UNSUPPORTED", "该支付方式暂未开放"),
    PAY_CREATE_FAILED("PAY_CREATE_FAILED", "创建支付失败"),
    ORDER_EXPIRED("ORDER_EXPIRED", "订单已超时关闭，请重新下单"),
    INTERNAL("INTERNAL", "服务暂时不可用，请稍后再试");

    private final String code;
    private final String defaultMessage;

    ErrorCode(String code, String defaultMessage) {
        this.code = code;
        this.defaultMessage = defaultMessage;
    }
}
