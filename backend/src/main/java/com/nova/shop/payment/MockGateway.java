package com.nova.shop.payment;

import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.Map;

/**
 * 演示网关：不接任何真实渠道，生成可展示的模拟支付参数。
 * 用户在订单页点「模拟支付成功」触发回调（HMAC 验签）完成状态流转。
 */
@Component
public class MockGateway implements PaymentGateway {

    private final String method;

    public MockGateway() { this.method = "mock"; }

    protected MockGateway(String method) { this.method = method; }

    @Override
    public String method() { return method; }

    @Override
    public PaymentResult create(PaymentContext ctx) {
        String demoUrl = "/api/v1/payments/demo-qr?order_no=" + ctx.getOrderNo()
                + "&amount=" + ctx.getAmountMinor();
        return PaymentResult.builder()
                .mode("mock")
                .qrCodeUrl(demoUrl)
                .checkoutUrl(null)
                .amount(String.format(java.util.Locale.ROOT, "%.2f", ctx.getAmountMinor() / 100.0))
                .expireAt(OffsetDateTime.now().plusMinutes(ctx.getExpireMinutes()).toString())
                .extra(Map.of("demo", true, "order_no", ctx.getOrderNo()))
                .instruction("演示模式：请在订单页点击「模拟支付成功」完成支付")
                .build();
    }

    @Override
    public boolean verify(String rawBody, Map<String, String> params, String signature, String secret) {
        if (signature == null || secret == null || secret.isBlank()) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String expect = HexFormat.of().formatHex(mac.doFinal(rawBody.getBytes(StandardCharsets.UTF_8)));
            return expect.equalsIgnoreCase(signature);
        } catch (Exception e) {
            throw new ApiException(ErrorCode.INTERNAL);
        }
    }
}
