package com.nova.shop.payment;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Map;

/** 按支付方式选择网关。USDT 用内置的转账网关（无需外部 SDK）。 */
@Component
@RequiredArgsConstructor
public class PaymentGatewayFactory {

    private final AlipayGateway alipay;
    private final WechatGateway wechat;
    private final UsdtGateway usdt;
    private final MockGateway mock;

    public PaymentGateway get(String method) {
        if (method == null) return mock;
        return switch (method) {
            case "alipay" -> alipay;
            case "wechat" -> wechat;
            default -> method.startsWith("usdt") ? usdt : mock;
        };
    }

    /** 所有支持的渠道。 */
    public Map<String, String> supported() {
        return Map.of(
                "alipay", "支付宝",
                "wechat", "微信支付"
        );
    }
}
