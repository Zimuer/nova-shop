package com.nova.shop.payment;

import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.Map;

/** USDT 转账网关：展示收款地址与金额，链上确认由回调/人工核对完成。 */
@Component
public class UsdtGateway implements PaymentGateway {

    @Value("${pay.usdt.trc20-address:TQ7xKZ9vN2mP4rL8sW1yH3uE5dA6bC9fG}")
    private String trc20Address;
    @Value("${pay.usdt.bep20-address:0xA1b2C3d4E5f60718293a4B5c6D7e8F9012345678}")
    private String bep20Address;

    @Override
    public String method() { return "usdt"; }

    @Override
    public PaymentResult create(PaymentContext ctx) {
        boolean trc20 = "usdt_trc20".equals(ctx.getSubject()) || ctx.getOrderNo() != null; // 默认 TRC20
        String address = trc20Address;
        String network = "TRC20";
        // 通过 orderNo 无法判断网络时统一给 TRC20；前端展示可选网络
        return PaymentResult.builder()
                .mode("mock")
                .address(address)
                .amount(String.format(java.util.Locale.ROOT, "%.2f", ctx.getAmountMinor() / 100.0))
                .expireAt(OffsetDateTime.now().plusMinutes(ctx.getExpireMinutes()).toString())
                .extra(Map.of("network", network, "address", address))
                .instruction("请向上述地址转账对应金额 USDT，链上确认后自动到账（演示环境请点模拟支付）")
                .build();
    }

    @Override
    public boolean verify(String rawBody, Map<String, String> params, String signature, String secret) {
        if (signature == null || secret == null) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(rawBody.getBytes(StandardCharsets.UTF_8)))
                    .equalsIgnoreCase(signature);
        } catch (Exception e) {
            throw new ApiException(ErrorCode.INTERNAL);
        }
    }
}
