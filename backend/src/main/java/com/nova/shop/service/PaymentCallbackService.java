package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.common.RequestContext;
import com.nova.shop.entity.*;
import com.nova.shop.mapper.*;
import com.nova.shop.payment.PaymentGateway;
import com.nova.shop.payment.PaymentGatewayFactory;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * 支付回调：参考文档 §8.3 第 4 条，四步缺一不可。
 *  1. 验签   2. 幂等键去重   3. 金额核对   4. 状态流转
 * 原始报文无条件写入 payment_callbacks，争议时唯一凭据。
 *
 * 演示环境用 HMAC-SHA256 共享密钥验签；生产环境应替换为渠道官方 SDK 验签。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentCallbackService {

    private final PaymentCallbackMapper callbackMapper;
    private final OrderMapper orderMapper;
    private final PaymentMapper paymentMapper;
    private final OrderStatusLogMapper logMapper;
    private final ObjectMapper objectMapper;
    private final PaymentGatewayFactory gatewayFactory;

    @Value("${pay.callback.secret:nova-demo-secret}")
    private String callbackSecret;

    @Transactional
    public Map<String, Object> handle(String method, String rawBody, String signature) {
        if (rawBody == null || rawBody.isBlank()) {
            throw new ApiException("INVALID_CALLBACK", "回调报文为空");
        }

        JsonNode body;
        try {
            body = objectMapper.readTree(rawBody);
        } catch (Exception e) {
            throw new ApiException("INVALID_CALLBACK", "回调报文格式错误");
        }

        String orderNo = firstText(body, "order_no", "out_trade_no");
        String tradeNo = firstText(body, "trade_no", "trade_no", "transaction_id");
        long amountMinor = -1;
        if (body.has("amount_minor")) amountMinor = body.get("amount_minor").asLong();
        else if (body.has("total_amount")) amountMinor = Math.round(body.get("total_amount").asDouble() * 100);
        String idemKey = text(body, "idempotency_key");
        if (idemKey == null || idemKey.isBlank()) idemKey = method + "_" + tradeNo + "_" + orderNo;

        PaymentCallback cb = new PaymentCallback();
        cb.setMethod(method);
        cb.setRawBody(rawBody);
        cb.setSignature(signature);

        // ---- 第 1 步：验签（按渠道选网关：alipay=RSA2，其余=HMAC）----
        Map<String, String> params = flattenJson(body);
        PaymentGateway gateway = gatewayFactory.get(method);
        boolean verified = gateway.verify(rawBody, params, signature, callbackSecret);
        cb.setVerified(verified);
        if (!verified) {
            // 验签失败用独立幂等键，避免与合法回调的幂等键冲突而掩盖 SIGN_INVALID
            cb.setIdempotencyKey("invalid_" + java.util.UUID.randomUUID());
            cb.setProcessStatus("failed");
            cb.setErrorMessage("验签失败");
            callbackMapper.insert(cb);
            throw new ApiException(ErrorCode.SIGN_INVALID);
        }
        cb.setIdempotencyKey(idemKey);

        // ---- 第 2 步：幂等键去重（唯一索引 + 插入结果）----
        try {
            callbackMapper.insert(cb);
        } catch (org.springframework.dao.DuplicateKeyException dup) {
            log.info("[{}] 重复回调已忽略 idemKey={}", RequestContext.get(), idemKey);
            return Map.of("result", "duplicate_ignored");
        } catch (Exception e) {
            // 其它入库错误不能伪装成重复回调，否则渠道不会再重试，订单会永久卡在待支付
            log.error("[{}] 支付回调入库失败 idemKey={}", RequestContext.get(), idemKey, e);
            throw new ApiException(ErrorCode.INTERNAL, "支付回调处理失败");
        }

        LambdaQueryWrapper<Order> oq = new LambdaQueryWrapper<Order>().eq(Order::getOrderNo, orderNo).last("LIMIT 1");
        Order order = orderMapper.selectOne(oq);
        if (order == null) {
            cb.setProcessStatus("failed");
            cb.setErrorMessage("订单不存在");
            callbackMapper.updateById(cb);
            throw new ApiException(ErrorCode.NOT_FOUND, "回调订单不存在");
        }

        // ---- 超时/关闭校验：过期订单不确认收款，标记为需人工退款 ----
        boolean orderExpired = "closed".equals(order.getOrderStatus())
                || (order.getExpiresAt() != null && order.getExpiresAt().isBefore(OffsetDateTime.now()));
        if (orderExpired && !"paid".equals(order.getOrderStatus())) {
            cb.setProcessStatus("failed");
            cb.setErrorMessage("订单已超时关闭，需原路退款");
            callbackMapper.updateById(cb);
            log.warn("[{}] 超时订单收到支付回调，已拒绝入账 orderNo={} tradeNo={}，请人工退款",
                    RequestContext.get(), orderNo, tradeNo);
            throw new ApiException(ErrorCode.ORDER_EXPIRED);
        }

        // ---- 第 3 步：金额核对 ----
        boolean amountOk = amountMinor == order.getTotalAmountMinor();
        cb.setAmountCheck(amountOk);
        if (!amountOk) {
            cb.setProcessStatus("failed");
            cb.setErrorMessage("金额不一致");
            callbackMapper.updateById(cb);
            throw new ApiException(ErrorCode.AMOUNT_MISMATCH);
        }

        // ---- 第 4 步：状态流转（仅 pending_payment → paid）----
        if ("paid".equals(order.getOrderStatus())) {
            cb.setProcessStatus("ignored");
            callbackMapper.updateById(cb);
            return Map.of("result", "already_paid");
        }
        String from = order.getOrderStatus();
        order.setOrderStatus("paid");
        order.setPaidAt(OffsetDateTime.now());
        order.setDeliveryStatus("processing");
        orderMapper.updateById(order);

        LambdaQueryWrapper<Payment> pq = new LambdaQueryWrapper<Payment>().eq(Payment::getOrderId, order.getId());
        Payment payment = paymentMapper.selectOne(pq);
        if (payment != null) {
            payment.setStatus("succeeded");
            payment.setTradeNo(tradeNo);
            payment.setPaidAt(OffsetDateTime.now());
            payment.setChainTxid(text(body, "chain_txid"));
            if (body.has("confirmations")) payment.setConfirmations(body.get("confirmations").asInt());
            paymentMapper.updateById(payment);
        }
        logMapper.insert(OrderStatusLog.of(order.getId(), from, "paid", "order", "支付回调确认"));

        cb.setProcessStatus("processed");
        callbackMapper.updateById(cb);
        return Map.of("result", "success", "order_no", orderNo);
    }

    /** 兼容多个字段名，取第一个非空值。 */
    private static String firstText(JsonNode n, String... keys) {
        for (String k : keys) {
            JsonNode v = n.get(k);
            if (v != null && !v.isNull() && !v.asText().isBlank()) return v.asText();
        }
        return null;
    }

    private static String text(JsonNode n, String key) {
        JsonNode v = n.get(key);
        return v == null || v.isNull() ? null : v.asText();
    }

    /** 把 JSON 顶层字段摊平成字符串 Map，供支付宝 RSA2 验签使用。 */
    private Map<String, String> flattenJson(JsonNode n) {
        Map<String, String> m = new java.util.HashMap<>();
        n.fields().forEachRemaining(e -> {
            JsonNode v = e.getValue();
            if (!v.isNull() && !v.isContainerNode()) m.put(e.getKey(), v.asText());
        });
        return m;
    }
}
