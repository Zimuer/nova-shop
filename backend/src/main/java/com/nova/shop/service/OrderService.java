package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nova.shop.common.*;
import com.nova.shop.dto.CreateOrderReq;
import com.nova.shop.dto.DeliveryReq;
import com.nova.shop.entity.*;
import com.nova.shop.mapper.*;
import com.nova.shop.payment.PaymentContext;
import com.nova.shop.payment.PaymentGateway;
import com.nova.shop.payment.PaymentGatewayFactory;
import com.nova.shop.payment.PaymentResult;
import com.nova.shop.security.JwtAuthFilter;
import com.nova.shop.security.SecurityHelper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.*;

/**
 * 订单核心服务：落实参考文档 §8.3 的五个必须做对的点。
 * 声明式事务保证「下单快照 + 订单 + 支付单」原子写入，交付状态与支付状态分开流转。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderMapper orderMapper;
    private final OrderItemMapper orderItemMapper;
    private final PaymentMapper paymentMapper;
    private final DeliveryMapper deliveryMapper;
    private final RedeemCodeMapper redeemCodeMapper;
    private final OrderStatusLogMapper logMapper;
    private final TicketMapper ticketMapper;
    private final PaymentOptionMapper paymentOptionMapper;
    private final OfferService offerService;
    private final ObjectMapper objectMapper;
    private final PaymentGatewayFactory paymentGatewayFactory;
    private final VariantService variantService;
    private final CouponService couponService;
    private final com.nova.shop.security.JwtUtil jwtUtil;

    private static final SecureRandom RANDOM = new SecureRandom();

    /**
     * 创建订单：版本校验 → 快照 → 双状态初始化 → token(只存 hash) → 支付单。
     * 事务保证一致性，任何一步失败整体回滚。
     */
    @Transactional
    public Map<String, Object> create(CreateOrderReq req) {
        VOffer offer = offerService.findRaw(req.getOfferId());

        // 1. 可下单校验
        if (!Boolean.TRUE.equals(offer.getOrderable())) {
            throw new ApiException(ErrorCode.NOT_ORDERABLE,
                    offer.getUnavailableReason() != null ? offer.getUnavailableReason() : "该商品暂时不可下单");
        }

        // 2. 找支付渠道（从数据库payment_options 读当前价与当前版本）
        LambdaQueryWrapper<PaymentOption> pq = new LambdaQueryWrapper<PaymentOption>()
                .eq(PaymentOption::getOfferId, req.getOfferId())
                .eq(PaymentOption::getMethod, req.getMethod())
                .last("LIMIT 1");
        PaymentOption option = paymentOptionMapper.selectOne(pq);
        if (option == null) throw new ApiException(ErrorCode.INVALID_METHOD, "不支持的支付方式：" + req.getMethod());
        if (!Boolean.TRUE.equals(option.getOrderable())) {
            throw new ApiException(ErrorCode.METHOD_UNAVAILABLE,
                    option.getUnavailableReason() != null ? option.getUnavailableReason() : "该支付渠道暂时维护中");
        }

        // 3. 规格：选择后以规格价为准，并把规格版本纳入报价版本
        OfferVariant variant = null;
        long unitPriceMinor = option.getPriceMinor();
        // 版本按「用户实际看到并选中的价格对象」校验：有规格用规格版本，否则用支付渠道版本。
        // 之前取 max(所有版本)，导致其他规格改价后，未改价规格的用户也被误判为旧价。
        int expectedVersion = option.getVersion() == null ? 1 : option.getVersion();
        if (req.getVariantId() != null) {
            variant = variantService.require(req.getOfferId(), req.getVariantId());
            unitPriceMinor = variant.getPriceMinor();
            expectedVersion = variant.getVersion() == null ? 1 : variant.getVersion();
        }

        // 4. ★ 报价版本校验：前端看到的版本与当前不一致 → 拒绝
        if (req.getOfferVersion() != null && !req.getOfferVersion().equals(expectedVersion)) {
            throw new ApiException(ErrorCode.PRICE_CHANGED);
        }

        int quantity = req.getQuantity() == null || req.getQuantity() < 1 ? 1 : req.getQuantity();
        long subtotalMinor = unitPriceMinor * quantity;

        // 5. 优惠券：手动券码优先，登录用户未填则自动选最优
        JwtAuthFilter.LoginUser loginUser = SecurityHelper.current();
        Long userId = loginUser == null ? null : Long.valueOf(loginUser.uid());
        Map<String, Object> couponResult = null;
        if (req.getCouponCode() != null && !req.getCouponCode().isBlank()) {
            couponResult = couponService.validate(req.getCouponCode(), subtotalMinor, userId, req.getOfferId());
            if (!Boolean.TRUE.equals(couponResult.get("valid"))) {
                throw new ApiException(ErrorCode.COUPON_INVALID, String.valueOf(couponResult.get("message")));
            }
        } else if (userId != null) {
            couponResult = couponService.autoBest(userId, subtotalMinor, req.getOfferId());
        }
        long discountMinor = 0;
        if (couponResult != null && Boolean.TRUE.equals(couponResult.get("valid"))
                && couponResult.get("discount_minor") != null) {
            discountMinor = ((Number) couponResult.get("discount_minor")).longValue();
        }
        long totalMinor = Math.max(0, subtotalMinor - discountMinor);

        // 4. 订单快照：product / plan / method / price / version 全部冻结
        Map<String, Object> product = parseMap(offer.getProductJson());
        Map<String, Object> plan = parseMap(offer.getPlanJson());
        Map<String, Object> category = parseMap(offer.getCategoryJson());

        Map<String, Object> productSnapshot = new LinkedHashMap<>();
        productSnapshot.put("offer_id", offer.getId());
        productSnapshot.put("product", product);
        productSnapshot.put("plan", plan);
        productSnapshot.put("category", category);
        productSnapshot.put("delivery_mode", offer.getDeliveryMode());
        productSnapshot.put("delivery_method", offer.getDeliveryMethod());
        productSnapshot.put("flow", offer.getFlow());
        if (variant != null) {
            Map<String, Object> vs = new LinkedHashMap<>();
            vs.put("id", variant.getId());
            vs.put("name", variant.getName());
            vs.put("sku", variant.getSku());
            vs.put("stock_status", variant.getStockStatus());
            productSnapshot.put("variant", vs);
        }

        Map<String, Object> priceSnapshot = new LinkedHashMap<>();
        priceSnapshot.put("method", req.getMethod());
        priceSnapshot.put("unit_price_minor", unitPriceMinor);
        priceSnapshot.put("offer_version", expectedVersion);
        priceSnapshot.put("quantity", quantity);
        priceSnapshot.put("subtotal_minor", subtotalMinor);
        priceSnapshot.put("discount_minor", discountMinor);
        priceSnapshot.put("coupon", couponResult == null || !Boolean.TRUE.equals(couponResult.get("valid"))
                ? null : Map.of("code", String.valueOf(couponResult.get("code")),
                "title", String.valueOf(couponResult.getOrDefault("title", "")),
                "discount_minor", discountMinor));
        priceSnapshot.put("total_amount_minor", totalMinor);
        priceSnapshot.put("currency", "CNY");

        // 5. 生成订单号 + access_token（明文只返回一次，数据库只存 SHA-256）
        String orderNo = genOrderNo();
        String token = genToken(32);
        String tokenHash = sha256(token);

        Order order = new Order();
        order.setOrderNo(orderNo);
        order.setUserId(userId);
        order.setContactEmail(req.getEmail());
        order.setTotalAmountMinor(totalMinor);
        order.setCurrency("CNY");
        order.setProductSnapshotJson(toJson(productSnapshot));
        order.setPriceSnapshotJson(toJson(priceSnapshot));
        order.setOrderStatus("pending_payment");
        order.setDeliveryStatus("pending");
        order.setAccessTokenHash(tokenHash);
        order.setTokenExpiresAt(OffsetDateTime.now().plusDays(30));
        order.setExpiresAt(OffsetDateTime.now().plusMinutes(15));
        orderMapper.insert(order);

        // 6. 订单项快照
        OrderItem item = new OrderItem();
        item.setOrderId(order.getId());
        item.setOfferId(offer.getId());
        item.setProductSnapshot(toJson(product));
        item.setPlanSnapshot(toJson(plan));
        item.setMethod(req.getMethod());
        item.setUnitPriceMinor(unitPriceMinor);
        item.setOfferVersion(expectedVersion);
        item.setQuantity(quantity);
        item.setTotalMinor(totalMinor);
        orderItemMapper.insert(item);

        // 7. 支付单
        Payment payment = new Payment();
        payment.setOrderId(order.getId());
        payment.setMethod(req.getMethod());
        payment.setAmountMinor(totalMinor);
        payment.setCurrency("CNY");
        payment.setStatus("pending");
        payment.setExpireAt(OffsetDateTime.now().plusMinutes(15));

        // 7.1 调用支付网关创建支付（支付宝/微信），参数落库
        PaymentResult payResult = createPaymentViaGateway(req.getMethod(), orderNo, totalMinor, product);
        if (payResult != null) {
            payment.setPayParamsJson(toJson(payResult));
            if (payResult.getQrCodeUrl() != null) payment.setQrCodeUrl(payResult.getQrCodeUrl());
            if (payResult.getAddress() != null) payment.setChainAddress(payResult.getAddress());
        }
        paymentMapper.insert(payment);

        if (variant != null) variantService.decreaseStock(variant.getId());
        if (couponResult != null && Boolean.TRUE.equals(couponResult.get("valid"))) {
            Object ucId = couponResult.get("user_coupon_id");
            couponService.consume(ucId == null ? null : Long.valueOf(String.valueOf(ucId)), order.getId());
        }

        logMapper.insert(OrderStatusLog.of(order.getId(), null, "pending_payment", "order", "订单创建"));

        // 8. 组装响应（对齐前端 createOrder 返回结构）
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("order_no", orderNo);
        out.put("access_token", token);   // 明文仅此一次
        out.put("email", req.getEmail());
        out.put("snapshot", buildSnapshot(productSnapshot, priceSnapshot));
        out.put("order_status", "pending_payment");
        out.put("delivery_status", "pending");
        out.put("payment", buildPaymentInfo(payment, req.getMethod(), totalMinor));
        out.put("total_amount_minor", totalMinor);
        out.put("discount_minor", discountMinor);
        out.put("coupon", couponResult == null || !Boolean.TRUE.equals(couponResult.get("valid"))
                ? null : Map.of("code", String.valueOf(couponResult.get("code")),
                "title", String.valueOf(couponResult.getOrDefault("title", "")),
                "discount_minor", discountMinor));
        out.put("created_at", OffsetDateTime.now().toString());
        out.put("paid_at", null);
        out.put("delivery_payload", null);
        return out;
    }

    /** 我的订单：按登录用户查（无需 token），返回精简列表。 */
    public Map<String, Object> mine(int page, int size, String status) {
        JwtAuthFilter.LoginUser u = SecurityHelper.require();
        com.baomidou.mybatisplus.core.metadata.IPage<Order> q =
                new com.baomidou.mybatisplus.extension.plugins.pagination.Page<>(page, size);
        LambdaQueryWrapper<Order> w = new LambdaQueryWrapper<Order>()
                .eq(Order::getUserId, Long.valueOf(u.uid()));
        if (status != null && !status.isBlank() && !"all".equals(status)) w.eq(Order::getOrderStatus, status);
        w.orderByDesc(Order::getCreatedAt);
        var p = orderMapper.selectPage(q, w);
        List<Map<String, Object>> items = p.getRecords().stream().map(o -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("order_no", o.getOrderNo());
            m.put("order_status", o.getOrderStatus());
            m.put("delivery_status", o.getDeliveryStatus());
            m.put("amount_minor", o.getTotalAmountMinor());
            m.put("email", o.getContactEmail());
            m.put("created_at", o.getCreatedAt() == null ? null : o.getCreatedAt().toString());
            Map<String, Object> ps = parseMap(o.getProductSnapshotJson());
            Object prodObj = ps.get("product");
            String name = null;
            if (prodObj instanceof Map<?, ?> pm) {
                Object n = pm.get("name");
                name = n == null ? null : String.valueOf(n);
            }
            m.put("product_name", name);
            return m;
        }).collect(java.util.stream.Collectors.toList());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items);
        out.put("total", p.getTotal());
        out.put("page", p.getCurrent());
        out.put("pages", p.getPages());
        return out;
    }

    /** 游客 / 注册用户按邮箱查最近 30 天订单。返回短期查单令牌。 */
    public Map<String, Object> lookup(String email) {
        if (email == null || email.isBlank() || !email.contains("@")) {
            throw new ApiException(ErrorCode.INVALID_EMAIL);
        }
        List<Order> orders = orderMapper.selectList(new LambdaQueryWrapper<Order>()
                .apply("lower(contact_email) = {0}", email.trim().toLowerCase())
                .ge(Order::getCreatedAt, OffsetDateTime.now().minusDays(30))
                .orderByDesc(Order::getCreatedAt));
        List<Map<String, Object>> items = orders.stream().map(o -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("order_no", o.getOrderNo());
            m.put("email", o.getContactEmail());
            m.put("order_status", o.getOrderStatus());
            m.put("delivery_status", o.getDeliveryStatus());
            m.put("amount_minor", o.getTotalAmountMinor());
            m.put("created_at", o.getCreatedAt() == null ? null : o.getCreatedAt().toString());
            m.put("access_token", jwtUtil.generateLookup(o.getId(), o.getOrderNo()));
            Map<String, Object> ps = parseMap(o.getProductSnapshotJson());
            Object prodObj = ps.get("product");
            if (prodObj instanceof Map<?, ?> pm) m.put("product_name", pm.get("name"));
            return m;
        }).toList();
        return Map.of("items", items);
    }

    /** 查询订单：token hash / 查单令牌校验；登录用户可凭 JWT 查看自己的订单。 */
    public Map<String, Object> get(String orderNo, String token) {
        Order order = findByNo(orderNo);
        boolean tokenOk = constantTimeEquals(sha256(token == null ? "" : token), order.getAccessTokenHash());
        if (!tokenOk && token != null && !token.isBlank()) {
            io.jsonwebtoken.Claims claims = jwtUtil.tryParse(token);
            if (claims != null && "lookup".equals(String.valueOf(claims.getOrDefault("kind", "")))
                    && orderNo.equals(String.valueOf(claims.getOrDefault("order_no", "")))) {
                tokenOk = true;
            }
        }
        if (!tokenOk) {
            // 登录用户：订单 user_id 与当前用户一致则放行
            JwtAuthFilter.LoginUser u = SecurityHelper.current();
            if (u == null || order.getUserId() == null
                    || !String.valueOf(order.getUserId()).equals(u.uid())) {
                throw new ApiException(ErrorCode.FORBIDDEN);
            }
        }
        return buildOrderView(order);
    }

    /** 模拟支付成功（演示接口）。真实环境由支付回调触发 payCallback。 */
    @Transactional
    public Map<String, Object> simulatePay(String orderNo) {
        Order order = findByNo(orderNo);
        if ("paid".equals(order.getOrderStatus())) return buildOrderView(order);
        // 超时校验：过期或已关闭的订单不允许支付（防止"钱付了单却关闭"的错配）
        if ("closed".equals(order.getOrderStatus()) || isExpired(order)) {
            throw new ApiException(ErrorCode.ORDER_EXPIRED);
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
            payment.setPaidAt(OffsetDateTime.now());
            paymentMapper.updateById(payment);
        }
        logMapper.insert(OrderStatusLog.of(order.getId(), from, "paid", "order", "演示支付成功"));
        logMapper.insert(OrderStatusLog.of(order.getId(), "pending", "processing", "delivery", "进入待交付"));
        return buildOrderView(order);
    }

    /**
     * 提交交付信息。按 delivery_mode 分支：
     *   stock       → 原子取卡（FOR UPDATE SKIP LOCKED）
     *   voucher     → 生成下载链接
     *   activation  → 校验账号后开通
     *   manual      → 创建工单，状态 processing
     */
    @Transactional
    public Map<String, Object> deliver(String orderNo, DeliveryReq req) {
        Order order = findByNo(orderNo);
        if (!"paid".equals(order.getOrderStatus())) {
            throw new ApiException("NOT_PAID", "订单尚未支付");
        }
        if ("succeeded".equals(order.getDeliveryStatus())) return buildOrderView(order);

        Map<String, Object> productSnapshot = parseMap(order.getProductSnapshotJson());
        String mode = str(productSnapshot, "delivery_mode");
        String offerId = str(productSnapshot, "offer_id");

        Map<String, Object> payload = new LinkedHashMap<>();
        String newStatus;

        switch (mode == null ? "" : mode) {
            case "stock" -> {
                RedeemCode code = redeemCodeMapper.lockOneAvailable(offerId);
                if (code == null) throw new ApiException(ErrorCode.NOT_ORDERABLE, "卡密库存不足，请联系客服");
                redeemCodeMapper.updateStatus(code.getId(), "used", order.getId());
                payload.put("type", "redeem_code");
                payload.put("code", code.getCode());
                newStatus = "succeeded";
            }
            case "voucher" -> {
                payload.put("type", "download_link");
                payload.put("url", "/demo-downloads/nova-prompt-bundle.zip");
                payload.put("expires_at", OffsetDateTime.now().plusDays(7).toString());
                newStatus = "succeeded";
            }
            case "activation" -> {
                String account = req == null ? null : req.getAccount();
                if (account == null || !account.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                    throw new ApiException(ErrorCode.INVALID_ACCOUNT);
                }
                payload.put("type", "activation");
                payload.put("account", account);
                payload.put("status", "succeeded");
                newStatus = "succeeded";
            }
            case "manual" -> {
                if (req == null || req.getContact() == null || req.getContact().isBlank()
                        || req.getRequirement() == null || req.getRequirement().isBlank()) {
                    throw new ApiException(ErrorCode.INVALID_TICKET);
                }
                Ticket t = new Ticket();
                t.setOrderId(order.getId());
                t.setContact(req.getContact());
                t.setRequirement(req.getRequirement());
                t.setStatus("processing");
                ticketMapper.insert(t);
                payload.put("type", "ticket");
                payload.put("contact", req.getContact());
                payload.put("requirement", req.getRequirement());
                payload.put("status", "processing");
                newStatus = "processing";
            }
            default -> throw new ApiException(ErrorCode.INTERNAL, "未知交付方式：" + mode);
        }

        // 写交付记录
        Delivery d = new Delivery();
        d.setOrderId(order.getId());
        d.setDeliveryMode(mode);
        d.setDeliveryMethod(str(productSnapshot, "delivery_method"));
        d.setStatus(newStatus);
        d.setPayloadJson(toJson(payload));
        if ("succeeded".equals(newStatus)) d.setDeliveredAt(OffsetDateTime.now());
        deliveryMapper.insert(d);

        String from = order.getDeliveryStatus();
        order.setDeliveryStatus(newStatus);
        if ("succeeded".equals(newStatus)) order.setDeliveredAt(OffsetDateTime.now());
        orderMapper.updateById(order);
        logMapper.insert(OrderStatusLog.of(order.getId(), from, newStatus, "delivery", "交付提交"));

        return buildOrderView(order);
    }

    // -------------------------------------------------------------------------
    // 内部工具
    // -------------------------------------------------------------------------

    private Order findByNo(String orderNo) {
        LambdaQueryWrapper<Order> q = new LambdaQueryWrapper<Order>().eq(Order::getOrderNo, orderNo).last("LIMIT 1");
        Order order = orderMapper.selectOne(q);
        if (order == null) throw new ApiException(ErrorCode.NOT_FOUND, "订单不存在或已过期");
        return order;
    }

    /** 订单是否支付超时（以订单 expires_at 为准）。 */
    public boolean isExpired(Order order) {
        return order.getExpiresAt() != null && order.getExpiresAt().isBefore(OffsetDateTime.now());
    }

    private Map<String, Object> buildOrderView(Order order) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("order_no", order.getOrderNo());
        out.put("email", order.getContactEmail());
        out.put("expires_at", order.getExpiresAt() == null ? null : order.getExpiresAt().toString());

        Map<String, Object> productSnapshot = parseMap(order.getProductSnapshotJson());
        Map<String, Object> priceSnapshot = parseMap(order.getPriceSnapshotJson());
        out.put("snapshot", buildSnapshot(productSnapshot, priceSnapshot));

        out.put("order_status", order.getOrderStatus());
        out.put("delivery_status", order.getDeliveryStatus());
        out.put("total_amount_minor", order.getTotalAmountMinor());
        out.put("discount_minor", priceSnapshot.get("discount_minor"));
        out.put("coupon", priceSnapshot.get("coupon"));
        out.put("created_at", order.getCreatedAt() == null ? null : order.getCreatedAt().toString());
        out.put("paid_at", order.getPaidAt() == null ? null : order.getPaidAt().toString());

        LambdaQueryWrapper<Payment> pq = new LambdaQueryWrapper<Payment>().eq(Payment::getOrderId, order.getId()).last("LIMIT 1");
        Payment payment = paymentMapper.selectOne(pq);
        if (payment != null) {
            out.put("payment", buildPaymentInfo(payment, payment.getMethod(), payment.getAmountMinor()));
        }

        LambdaQueryWrapper<Delivery> dq = new LambdaQueryWrapper<Delivery>()
                .eq(Delivery::getOrderId, order.getId()).orderByDesc(Delivery::getId).last("LIMIT 1");
        Delivery d = deliveryMapper.selectOne(dq);
        out.put("delivery_payload", d == null ? null : parseMap(d.getPayloadJson()));
        return out;
    }

    /** 合并 product/price 快照为前端期望的 snapshot 结构。 */
    private Map<String, Object> buildSnapshot(Map<String, Object> product, Map<String, Object> price) {
        Map<String, Object> s = new LinkedHashMap<>(product);
        s.putAll(price);
        return s;
    }

    private Map<String, Object> buildPaymentInfo(Payment p, String method, long totalMinor) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("method", method);
        m.put("amount", String.format(Locale.ROOT, "%.2f", totalMinor / 100.0));
        m.put("expire_at", p.getExpireAt() == null ? null : p.getExpireAt().toString());

        // 优先使用支付网关写入的参数
        if (p.getPayParamsJson() != null && !p.getPayParamsJson().isBlank()) {
            PaymentResult r;
            try { r = objectMapper.readValue(p.getPayParamsJson(), PaymentResult.class); }
            catch (Exception e) { r = null; }
            if (r != null) {
                m.put("mode", r.getMode());
                m.put("qr_code_url", r.getQrCodeUrl());
                m.put("checkout_url", r.getCheckoutUrl());
                m.put("address", r.getAddress() != null ? r.getAddress() : p.getChainAddress());
                m.put("instruction", r.getInstruction());
                if (r.getExtra() != null) m.putAll(r.getExtra());
                if ("usdt_trc20".equals(method) || "usdt_bep20".equals(method)) {
                    m.put("network", "usdt_trc20".equals(method) ? "TRC20" : "BEP20");
                }
                return m;
            }
        }
        // 兼容历史订单（无 pay_params_json）
        if (method.startsWith("usdt")) {
            m.put("network", "usdt_trc20".equals(method) ? "TRC20" : "BEP20");
            m.put("address", p.getChainAddress());
        } else {
            m.put("qr_code_url", p.getQrCodeUrl());
        }
        return m;
    }

    /** 调用支付网关创建支付参数；网关异常不影响下单（降级为无支付参数，仍可模拟支付）。 */
    private PaymentResult createPaymentViaGateway(String method, String orderNo, long amountMinor,
                                                   Map<String, Object> product) {
        try {
            String subject = String.valueOf(product.getOrDefault("name", "Nova 数字商品"));
            PaymentGateway gw = paymentGatewayFactory.get(method);
            return gw.create(PaymentContext.builder()
                    .orderNo(orderNo)
                    .amountMinor(amountMinor)
                    .subject(subject)
                    .expireMinutes(method.startsWith("usdt") ? 30 : 15)
                    .notifyUrl("")
                    .returnUrl("")
                    .build());
        } catch (Exception e) {
            log.warn("[{}] 创建支付参数失败，降级为无二维码: {}", method, e.getMessage());
            return null;
        }
    }

    private String genOrderNo() {
        return "NV" + java.time.Instant.now().toString().replaceAll("[^0-9]", "").substring(0, 12)
                + hex(4).toUpperCase(Locale.ROOT);
    }

    private String genToken(int len) {
        byte[] b = new byte[len];
        RANDOM.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    private String sha256(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte x : hash) sb.append(String.format("%02x", x));
            return sb.toString();
        } catch (Exception e) {
            throw new ApiException(ErrorCode.INTERNAL);
        }
    }

    /** 定长比较，防时序侧信道。 */
    private boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null) return false;
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }

    private String hex(int len) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < len; i++) sb.append(Integer.toHexString(RANDOM.nextInt(16)));
        return sb.toString();
    }

    private Map<String, Object> parseMap(String json) {
        if (json == null || json.isBlank()) return new LinkedHashMap<>();
        try { return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {}); }
        catch (Exception e) { return new LinkedHashMap<>(); }
    }

    private String toJson(Object o) {
        try { return objectMapper.writeValueAsString(o); }
        catch (Exception e) { throw new ApiException(ErrorCode.INTERNAL, "数据序列化失败"); }
    }

    private static String str(Map<String, Object> m, String key) {
        Object v = m.get(key);
        return v == null ? null : String.valueOf(v);
    }
}
