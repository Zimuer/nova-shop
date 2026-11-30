package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.nova.shop.entity.Order;
import com.nova.shop.entity.OrderStatusLog;
import com.nova.shop.entity.Payment;
import com.nova.shop.entity.OfferVariant;
import com.nova.shop.mapper.OrderMapper;
import com.nova.shop.mapper.OrderStatusLogMapper;
import com.nova.shop.mapper.PaymentMapper;
import com.nova.shop.mapper.OfferVariantMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

/**
 * 支付超时自动关单。
 * 每 30 秒扫描 order_status='pending_payment' 且 expires_at < now 的订单，
 * 原子地改成 closed，同时把支付单置为 expired、归还规格库存、写状态日志。
 *
 * 说明：采用数据库条件更新（UPDATE ... WHERE order_status='pending_payment'）保证幂等，
 * 多实例部署时也不会重复关单或重复还库存。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OrderExpirationScheduler {

    private final OrderMapper orderMapper;
    private final PaymentMapper paymentMapper;
    private final OrderStatusLogMapper logMapper;
    private final OfferVariantMapper variantMapper;

    @Value("${app.order.close-batch-size:200}")
    private int batchSize;

    @Scheduled(fixedDelayString = "${app.order.close-scan-ms:30000}", initialDelay = 15000)
    public void closeExpiredOrders() {
        List<Order> expired = orderMapper.selectList(new LambdaQueryWrapper<Order>()
                .eq(Order::getOrderStatus, "pending_payment")
                .isNotNull(Order::getExpiresAt)
                .lt(Order::getExpiresAt, OffsetDateTime.now())
                .orderByAsc(Order::getExpiresAt)
                .last("LIMIT " + batchSize));
        if (expired.isEmpty()) return;
        log.info("[订单超时] 扫描到 {} 个待关闭订单", expired.size());
        int closed = 0;
        for (Order order : expired) {
            try {
                if (closeOne(order)) closed++;
            } catch (Exception e) {
                log.error("[订单超时] 关单失败 orderNo={}", order.getOrderNo(), e);
            }
        }
        log.info("[订单超时] 本轮关闭 {} 个订单", closed);
    }

    @Transactional
    public boolean closeOne(Order order) {
        // 条件更新：仅当仍是 pending_payment 才关闭，保证并发/多实例幂等
        int rows = orderMapper.update(null, new LambdaUpdateWrapper<Order>()
                .eq(Order::getId, order.getId())
                .eq(Order::getOrderStatus, "pending_payment")
                .set(Order::getOrderStatus, "closed")
                .set(Order::getUpdatedAt, OffsetDateTime.now()));
        if (rows == 0) return false; // 已被其它线程/回调处理

        // 支付单置为 expired（仅未支付的）
        paymentMapper.update(null, new LambdaUpdateWrapper<Payment>()
                .eq(Payment::getOrderId, order.getId())
                .eq(Payment::getStatus, "pending")
                .set(Payment::getStatus, "expired"));

        // 归还规格库存（下单时扣减过）
        restoreStock(order);

        logMapper.insert(OrderStatusLog.of(order.getId(), "pending_payment", "closed", "order", "支付超时自动关闭"));
        return true;
    }

    /** 从订单快照中取规格 id，归还库存。快照无规格或无库存池时跳过。 */
    private void restoreStock(Order order) {
        try {
            Map<String, Object> ps = new com.fasterxml.jackson.databind.ObjectMapper()
                    .readValue(order.getProductSnapshotJson(), Map.class);
            Object variant = ps == null ? null : ps.get("variant");
            if (!(variant instanceof Map<?, ?> vm)) return;
            Object id = vm.get("id");
            if (id == null) return;
            Long variantId = Long.valueOf(String.valueOf(id));
            OfferVariant v = variantMapper.selectById(variantId);
            if (v == null || v.getStockQty() == null) return; // 无库存池的演示规格
            variantMapper.update(null, new LambdaUpdateWrapper<OfferVariant>()
                    .eq(OfferVariant::getId, variantId)
                    .setSql("stock_qty = stock_qty + 1"));
        } catch (Exception e) {
            log.warn("[订单超时] 归还库存失败 orderNo={}: {}", order.getOrderNo(), e.getMessage());
        }
    }
}
