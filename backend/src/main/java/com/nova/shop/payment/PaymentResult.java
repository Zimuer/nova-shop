package com.nova.shop.payment;

import lombok.Builder;
import lombok.Data;

import java.util.Map;

/** 支付创建结果，直接序列化进 payments.pay_params_json 并回传前端。 */
@Data
@Builder
public class PaymentResult {
    private String mode;              // mock / sandbox / live
    private String checkoutUrl;       // PC 跳转支付地址（alipay page pay）
    private String qrCodeUrl;         // 二维码内容/链接
    private String address;           // USDT 收款地址
    private String amount;            // 展示金额
    private String expireAt;
    private Map<String, Object> extra; // 渠道特有参数（如支付宝 form 表单字段）
    private String instruction;       // 前端提示文案
}
