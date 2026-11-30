package com.nova.shop.payment;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * 微信支付网关（占位 + 演示降级）：
 *  - 微信支付 V3 需要商户证书序列号 + APIv3 密钥 + 平台证书验签，接入成本高于支付宝。
 *  - 当前未配置商户参数时降级为 mock，流程可完整演示。
 *  - 生产接入位置：create() 中调用 wechatpay-java SDK 的 NativePay / JsapiPay，
 *    verify() 中用平台证书验签回调的 Wechatpay-Signature。
 */
@Slf4j
@Component
public class WechatGateway implements PaymentGateway {

    @Value("${pay.wechat.app-id:}") private String appId;
    @Value("${pay.wechat.mch-id:}") private String mchId;

    private boolean configured() {
        return appId != null && !appId.isBlank() && mchId != null && !mchId.isBlank();
    }

    @Override
    public String method() { return "wechat"; }

    @Override
    public PaymentResult create(PaymentContext ctx) {
        if (!configured()) {
            log.warn("[wechat] 未配置商户参数，降级为 mock 模式（生产请用 wechatpay-java SDK 接入 V3 Native 支付）");
            PaymentResult r = new MockGateway("wechat").create(ctx);
            r.setInstruction("演示模式：微信支付尚未配置商户参数，请点击「模拟支付成功」完成支付");
            return r;
        }
        // 生产接入占位：返回明确说明，避免误以为已真实收款
        return PaymentResult.builder()
                .mode("sandbox")
                .checkoutUrl(null)
                .qrCodeUrl(null)
                .amount(String.format(java.util.Locale.ROOT, "%.2f", ctx.getAmountMinor() / 100.0))
                .expireAt(OffsetDateTime.now().plusMinutes(ctx.getExpireMinutes()).toString())
                .extra(Map.of("note", "wechat V3 待接入 wechatpay-java SDK"))
                .instruction("微信支付 V3 需配置商户证书与 APIv3 密钥后接入 SDK")
                .build();
    }

    @Override
    public boolean verify(String rawBody, Map<String, String> params, String signature, String secret) {
        return new MockGateway("wechat").verify(rawBody, params, signature, secret);
    }
}
