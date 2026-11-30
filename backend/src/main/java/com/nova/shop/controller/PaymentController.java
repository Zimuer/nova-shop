package com.nova.shop.controller;

import com.nova.shop.common.R;
import com.nova.shop.payment.PaymentGatewayFactory;
import com.nova.shop.service.PaymentCallbackService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentCallbackService callbackService;
    private final PaymentGatewayFactory gatewayFactory;

    /** GET /api/v1/payments/config —— 前端获取可用支付方式列表 */
    @GetMapping("/config")
    public R<Map<String, Object>> config() {
        return R.ok(Map.of("methods", gatewayFactory.supported()));
    }

    /** GET /api/v1/payments/demo-qr —— 演示二维码（返回一个本地 data URI 占位） */
    @GetMapping("/demo-qr")
    public R<Map<String, Object>> demoQr(@RequestParam String order_no, @RequestParam long amount) {
        String svg = "<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>"
                + "<rect width='240' height='240' fill='#fff'/>"
                + "<text x='120' y='110' font-size='14' text-anchor='middle' fill='#666'>DEMO QR</text>"
                + "<text x='120' y='140' font-size='12' text-anchor='middle' fill='#999'>" + order_no + "</text>"
                + "<text x='120' y='165' font-size='16' text-anchor='middle' fill='#111'>¥" + String.format(java.util.Locale.ROOT, "%.2f", amount / 100.0) + "</text>"
                + "</svg>";
        String dataUri = "data:image/svg+xml;base64," + java.util.Base64.getEncoder()
                .encodeToString(svg.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        return R.ok(Map.of("qr_data_uri", dataUri, "order_no", order_no, "demo", true));
    }

    /**
     * POST /api/v1/payments/notify/:method —— 支付回调。
     * 验签 → 幂等 → 金额核对 → 状态流转，原始报文必存。
     * 演示环境用 HMAC-SHA256（签名 = HMAC(rawBody, secret)），生产环境换官方 SDK 验签。
     */
    @PostMapping("/notify/{method}")
    public R<Map<String, Object>> notify(@PathVariable String method,
                                         @RequestBody String rawBody,
                                         @RequestHeader(value = "X-Signature", required = false) String signature) {
        return R.ok(callbackService.handle(method, rawBody, signature));
    }
}
