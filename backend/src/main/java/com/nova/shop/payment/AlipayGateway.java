package com.nova.shop.payment;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * 支付宝网关（配置驱动）：
 *  - 未配置 app-id/private-key → 自动降级 mock（演示可跑通）
 *  - 配置了密钥 → 按支付宝开放平台 RSA2 签名生成支付请求（沙箱/生产）
 *    · method=alipay.trade.page.pay  电脑网站支付（checkout_url）
 *    · 回调验签用 alipay 公钥（RSA2）
 * 生产接入只需在环境变量填 ALIPAY_APP_ID / ALIPAY_PRIVATE_KEY / ALIPAY_PUBLIC_KEY，
 * 并把 ALIPAY_SANDBOX=false、回调地址改为公网可访问地址。
 */
@Slf4j
@Component
public class AlipayGateway implements PaymentGateway {

    @Value("${pay.alipay.app-id:}") private String appId;
    @Value("${pay.alipay.private-key:}") private String privateKey;
    @Value("${pay.alipay.public-key:}") private String publicKey;
    @Value("${pay.alipay.sandbox:true}") private boolean sandbox;
    @Value("${pay.notify-base-url:}") private String notifyBaseUrl;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private boolean configured() {
        return appId != null && !appId.isBlank() && privateKey != null && !privateKey.isBlank();
    }

    private String gatewayUrl() {
        return sandbox
                ? "https://openapi-sandbox.dl.alipaydev.com/gateway.do"
                : "https://openapi.alipay.com/gateway.do";
    }

    @Override
    public String method() { return "alipay"; }

    @Override
    public PaymentResult create(PaymentContext ctx) {
        if (!configured()) {
            log.warn("[alipay] 未配置商户密钥，降级为 mock 模式");
            return new MockGateway("alipay").create(ctx);
        }
        try {
            Map<String, String> biz = new LinkedHashMap<>();
            biz.put("out_trade_no", ctx.getOrderNo());
            biz.put("total_amount", String.format(Locale.ROOT, "%.2f", ctx.getAmountMinor() / 100.0));
            biz.put("subject", ctx.getSubject());
            biz.put("product_code", "FAST_INSTANT_TRADE_PAY");

            Map<String, String> params = new LinkedHashMap<>();
            params.put("app_id", appId);
            params.put("method", "alipay.trade.page.pay");
            params.put("format", "JSON");
            params.put("charset", "utf-8");
            params.put("sign_type", "RSA2");
            params.put("timestamp", LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
            params.put("version", "1.0");
            if (ctx.getNotifyUrl() != null && !ctx.getNotifyUrl().isBlank()) params.put("notify_url", ctx.getNotifyUrl());
            if (ctx.getReturnUrl() != null && !ctx.getReturnUrl().isBlank()) params.put("return_url", ctx.getReturnUrl());
            params.put("biz_content", objectMapper.writeValueAsString(biz));

            String sign = rsa2Sign(sortedParamsToSignString(params), privateKey);
            params.put("sign", sign);

            StringBuilder url = new StringBuilder(gatewayUrl()).append("?");
            for (Map.Entry<String, String> e : params.entrySet()) {
                url.append(e.getKey()).append('=')
                   .append(URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8)).append('&');
            }
            url.setLength(url.length() - 1);

            return PaymentResult.builder()
                    .mode(sandbox ? "sandbox" : "live")
                    .checkoutUrl(url.toString())
                    .qrCodeUrl(null)
                    .amount(String.format(Locale.ROOT, "%.2f", ctx.getAmountMinor() / 100.0))
                    .expireAt(OffsetDateTime.now().plusMinutes(ctx.getExpireMinutes()).toString())
                    .extra(Map.of("app_id", appId, "sign_type", "RSA2"))
                    .instruction(sandbox ? "支付宝沙箱支付（请使用沙箱买家账号）" : "支付宝支付")
                    .build();
        } catch (Exception e) {
            log.error("[alipay] 创建支付失败", e);
            throw new ApiException(ErrorCode.PAY_CREATE_FAILED);
        }
    }

    @Override
    public boolean verify(String rawBody, Map<String, String> params, String signature, String secret) {
        // 无公钥配置：兼容演示 HMAC
        if (publicKey == null || publicKey.isBlank()) {
            return new MockGateway("alipay").verify(rawBody, params, signature, secret);
        }
        if (signature == null || params == null) return false;
        try {
            Map<String, String> sorted = new TreeMap<>(params);
            sorted.remove("sign");
            sorted.remove("sign_type");
            String signString = sortedParamsToSignString(sorted);
            return rsa2Verify(signString, signature, publicKey);
        } catch (Exception e) {
            log.warn("[alipay] 验签异常", e);
            return false;
        }
    }

    // ---- RSA2 工具 ----

    private String sortedParamsToSignString(Map<String, String> params) {
        TreeMap<String, String> sorted = new TreeMap<>(params);
        StringBuilder sb = new StringBuilder();
        boolean first = true;
        for (Map.Entry<String, String> e : sorted.entrySet()) {
            if (e.getValue() == null || e.getValue().isEmpty()) continue;
            if (!first) sb.append('&');
            sb.append(e.getKey()).append('=').append(e.getValue());
            first = false;
        }
        return sb.toString();
    }

    private PrivateKey loadPrivateKey(String pem) throws Exception {
        String key = pem.replace("-----BEGIN PRIVATE KEY-----", "")
                .replace("-----END PRIVATE KEY-----", "")
                .replaceAll("\\s", "");
        byte[] der = Base64.getDecoder().decode(key);
        return KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(der));
    }

    private PublicKey loadPublicKey(String pem) throws Exception {
        String key = pem.replace("-----BEGIN PUBLIC KEY-----", "")
                .replace("-----END PUBLIC KEY-----", "")
                .replaceAll("\\s", "");
        byte[] der = Base64.getDecoder().decode(key);
        return KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(der));
    }

    private String rsa2Sign(String data, String pem) throws Exception {
        Signature sig = Signature.getInstance("SHA256withRSA");
        sig.initSign(loadPrivateKey(pem));
        sig.update(data.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(sig.sign());
    }

    private boolean rsa2Verify(String data, String sign, String pem) throws Exception {
        Signature sig = Signature.getInstance("SHA256withRSA");
        sig.initVerify(loadPublicKey(pem));
        sig.update(data.getBytes(StandardCharsets.UTF_8));
        return sig.verify(Base64.getDecoder().decode(sign));
    }
}
