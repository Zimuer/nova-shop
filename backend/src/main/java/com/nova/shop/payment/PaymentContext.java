package com.nova.shop.payment;

import lombok.Builder;
import lombok.Data;

/** 创建支付所需上下文。 */
@Data
@Builder
public class PaymentContext {
    private String orderNo;
    private long amountMinor;         // 整数分
    private String subject;           // 商品标题
    private String notifyUrl;         // 回调地址
    private String returnUrl;         // 前端跳回地址
    private int expireMinutes;
}
