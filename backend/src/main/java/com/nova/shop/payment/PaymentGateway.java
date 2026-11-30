package com.nova.shop.payment;

import java.util.Map;

/**
 * 支付网关统一接口。所有渠道实现这三个能力，订单服务只依赖此接口。
 * 模式：mock（演示）/ sandbox（沙箱）/ live（生产），由配置 + 是否具备密钥决定。
 */
public interface PaymentGateway {

    /** 支持的支付方式标识，如 alipay / wechat / usdt_trc20 */
    String method();

    /** 创建支付，返回给前端展示的参数（二维码链接 / 跳转地址 / 收款地址）。 */
    PaymentResult create(PaymentContext ctx);

    /**
     * 校验回调签名。验签细节各渠道不同：
     *  - mock：HMAC(rawBody, secret)
     *  - alipay：RSA2 验签（生产用官方公钥）
     * 返回 true 表示签名有效。
     */
    boolean verify(String rawBody, Map<String, String> params, String signature, String secret);
}
