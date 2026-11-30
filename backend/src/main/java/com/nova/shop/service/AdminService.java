package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.entity.*;
import com.nova.shop.mapper.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

/** 管理后台业务：商品/分类/帮助/用户/订单/卡密 的增删改查。 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private final CategoryMapper categoryMapper;
    private final ProductMapper productMapper;
    private final PlanMapper planMapper;
    private final OfferMapper offerMapper;
    private final PaymentOptionMapper paymentOptionMapper;
    private final ArticleMapper articleMapper;
    private final UserMapper userMapper;
    private final OrderMapper orderMapper;
    private final OrderItemMapper orderItemMapper;
    private final RedeemCodeMapper redeemCodeMapper;
    private final DeliveryMapper deliveryMapper;
    private final TicketMapper ticketMapper;
    private final TicketAttachmentMapper ticketAttachmentMapper;
    private final TicketReplyMapper ticketReplyMapper;
    private final OrderStatusLogMapper logMapper;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;

    // ---------- 仪表盘 ----------
    public Map<String, Object> dashboard() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("products", productMapper.selectCount(null));
        m.put("offers", offerMapper.selectCount(null));
        m.put("articles", articleMapper.selectCount(null));
        m.put("users", userMapper.selectCount(null));
        m.put("orders", orderMapper.selectCount(null));
        m.put("paid_orders", orderMapper.selectCount(new LambdaQueryWrapper<Order>()
                .eq(Order::getOrderStatus, "paid")));
        m.put("pending_delivery", orderMapper.selectCount(new LambdaQueryWrapper<Order>()
                .eq(Order::getOrderStatus, "paid").eq(Order::getDeliveryStatus, "processing")));
        m.put("available_codes", redeemCodeMapper.selectCount(new LambdaQueryWrapper<RedeemCode>()
                .eq(RedeemCode::getStatus, "available")));
        List<Map<String, Object>> recent = orderMapper.selectList(new LambdaQueryWrapper<Order>()
                .orderByDesc(Order::getCreatedAt).last("LIMIT 5")).stream().map(o -> {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("order_no", o.getOrderNo());
            r.put("amount_minor", o.getTotalAmountMinor());
            r.put("order_status", o.getOrderStatus());
            r.put("created_at", o.getCreatedAt() == null ? null : o.getCreatedAt().toString());
            return r;
        }).toList();
        m.put("recent_orders", recent);
        return m;
    }

    // ---------- 分类 ----------
    public List<Category> listCategories() {
        return categoryMapper.selectList(new LambdaQueryWrapper<Category>().orderByAsc(Category::getSortOrder));
    }

    @Transactional
    public Category saveCategory(Category c) {
        if (c.getId() == null || c.getId().isBlank()) throw new ApiException(ErrorCode.INVALID_PARAM, "分类 id 必填");
        if (categoryMapper.selectById(c.getId()) != null) {
            categoryMapper.updateById(c);
        } else {
            if (c.getSortOrder() == null) c.setSortOrder(0);
            categoryMapper.insert(c);
        }
        return categoryMapper.selectById(c.getId());
    }

    @Transactional
    public void deleteCategory(String id) {
        long used = offerMapper.selectCount(new LambdaQueryWrapper<Offer>().eq(Offer::getCategoryId, id));
        if (used > 0) throw new ApiException(ErrorCode.INVALID_PARAM, "该分类下仍有商品，无法删除");
        categoryMapper.deleteById(id);
    }

    // ---------- 商品（product + offer + payment_options）----------
    public Map<String, Object> listProducts(int page, int size, String keyword) {
        LambdaQueryWrapper<Product> q = new LambdaQueryWrapper<Product>();
        if (keyword != null && !keyword.isBlank()) {
            q.and(w -> w.like(Product::getName, keyword).or().like(Product::getSku, keyword).or().like(Product::getSlug, keyword));
        }
        q.orderByDesc(Product::getCreatedAt);
        IPage<Product> p = productMapper.selectPage(new Page<>(page, size), q);
        List<Map<String, Object>> items = p.getRecords().stream().map(pr -> {
            Map<String, Object> m = objectMapper.convertValue(pr, Map.class);
            List<Offer> offers = offerMapper.selectList(new LambdaQueryWrapper<Offer>().eq(Offer::getProductId, pr.getId()));
            m.put("offer_count", offers.size());
            m.put("offers", offers);
            return m;
        }).toList();
        return pageResult(p, items);
    }

    /** 保存商品三件套：product + plan + offer + payment_options（新建或更新）。 */
    @Transactional
    public Map<String, Object> saveProduct(Map<String, Object> body) {
        String productId = str(body, "id");
        String name = str(body, "name");
        String sku = str(body, "sku");
        String slug = str(body, "slug");
        String categoryId = str(body, "category_id");
        if (productId == null || name == null || sku == null || slug == null || categoryId == null) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "id/name/sku/slug/category_id 必填");
        }
        // 上架/下架统一由 orderable 决定，product.status 与 offer.orderable 保持同步
        boolean orderable = boolVal(body, "orderable", true);
        Product p = new Product();
        p.setId(productId); p.setName(name); p.setSku(sku); p.setSlug(slug); p.setCategoryId(categoryId);
        p.setKind(str(body, "kind") == null ? "license" : str(body, "kind"));
        p.setDescription(str(body, "description"));
        p.setImageUrl(str(body, "image_url"));
        p.setNameEn(str(body, "name_en"));
        p.setStatus(orderable ? "active" : "archived");
        if (productMapper.selectById(productId) == null) {
            p.setCreatedAt(OffsetDateTime.now()); productMapper.insert(p);
        } else {
            productMapper.updateById(p);
        }

        // plan：优先复用该商品已有的第一个方案（兼容自定义 ID 的迁移数据），没有再按约定 pln_{productId} 建
        Plan existingPlan = planMapper.selectOne(new LambdaQueryWrapper<Plan>()
                .eq(Plan::getProductId, productId).orderByAsc(Plan::getId).last("LIMIT 1"));
        String planId = existingPlan != null ? existingPlan.getId() : "pln_" + productId;
        Plan plan = planMapper.selectById(planId);
        if (plan == null) {
            plan = new Plan();
            plan.setId(planId); plan.setProductId(productId);
            plan.setName(name); plan.setSlug(slug);
            plan.setDurationValue(intVal(body, "duration_value", 1));
            plan.setDurationUnit(str(body, "duration_unit") == null ? "year" : str(body, "duration_unit"));
            plan.setSpecsJson(jsonStr(body.get("specs"), "[]"));
            plan.setIncludesJson(jsonStr(body.get("includes"), "[]"));
            plan.setCreatedAt(OffsetDateTime.now());
            planMapper.insert(plan);
        }

        // offer：优先复用该商品已有的第一个报价（避免编辑时按约定 ID 新建出重复报价），没有再按约定 off_{productId} 建
        Offer offer = offerMapper.selectOne(new LambdaQueryWrapper<Offer>()
                .eq(Offer::getProductId, productId).orderByAsc(Offer::getId).last("LIMIT 1"));
        boolean newOffer = offer == null;
        String offerId = newOffer ? "off_" + productId : offer.getId();
        if (newOffer) {
            offer = new Offer(); offer.setId(offerId); offer.setProductId(productId);
            offer.setPlanId(planId); offer.setCategoryId(categoryId);
            offer.setCreatedAt(OffsetDateTime.now());
        }
        offer.setDeliveryMethod(str(body, "delivery_method") == null ? "redeem_code" : str(body, "delivery_method"));
        String mode = str(body, "delivery_mode") == null ? "stock" : str(body, "delivery_mode");
        if (!List.of("voucher", "stock", "activation", "manual").contains(mode)) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "delivery_mode 必须是 voucher/stock/activation/manual");
        }
        offer.setDeliveryMode(mode);
        offer.setFlow(str(body, "flow") == null ? "standard" : str(body, "flow"));
        long price = longVal(body, "price_minor", 0);
        long listPrice = longVal(body, "list_price_minor", price);
        if (price < 0) throw new ApiException(ErrorCode.INVALID_PARAM, "价格不能为负");
        offer.setPriceMinor(price); offer.setListPriceMinor(listPrice);
        offer.setCurrency("CNY");
        offer.setOrderable(orderable);
        offer.setUnavailableReason(str(body, "unavailable_reason"));
        offer.setFeatured(boolVal(body, "featured", false));
        offer.setBadge(str(body, "badge"));
        offer.setUpdatedAt(OffsetDateTime.now());
        if (newOffer) offerMapper.insert(offer); else offerMapper.updateById(offer);

        // payment_options：
        //  - 传了数组 → 按数组覆盖（改价时 version +1）
        //  - 没传（管理端编辑只改售价）→ 把新售价同步到该报价已有的全部渠道，保证前台展示价一致，version +1
        Object poObj = body.get("payment_options");
        if (!(poObj instanceof List<?>) || ((List<?>) poObj).isEmpty()) {
            List<PaymentOption> existing = paymentOptionMapper.selectList(
                    new LambdaQueryWrapper<PaymentOption>().eq(PaymentOption::getOfferId, offerId));
            for (PaymentOption po : existing) {
                if (po.getPriceMinor() != null && po.getPriceMinor() != price) {
                    po.setVersion((po.getVersion() == null ? 1 : po.getVersion()) + 1);
                }
                po.setPriceMinor(price);
                po.setListPriceMinor(listPrice);
                po.setUpdatedAt(OffsetDateTime.now());
                paymentOptionMapper.updateById(po);
            }
        } else if (poObj instanceof List<?> poList) {
            for (Object o : poList) {
                if (!(o instanceof Map<?, ?> pm)) continue;
                String method = str(pm, "method");
                long poPrice = longVal(pm, "price_minor", price);
                if (method == null) continue;
                LambdaQueryWrapper<PaymentOption> pq = new LambdaQueryWrapper<PaymentOption>()
                        .eq(PaymentOption::getOfferId, offerId).eq(PaymentOption::getMethod, method);
                PaymentOption po = paymentOptionMapper.selectOne(pq);
                if (po == null) {
                    po = new PaymentOption(); po.setOfferId(offerId); po.setMethod(method);
                    po.setVersion(1); po.setCreatedAt(OffsetDateTime.now());
                } else if (po.getPriceMinor() != poPrice) {
                    po.setVersion((po.getVersion() == null ? 1 : po.getVersion()) + 1); // ★ 改价版本 +1
                }
                po.setPriceMinor(poPrice);
                po.setListPriceMinor(longVal(pm, "list_price_minor", listPrice));
                po.setOrderable(boolVal(pm, "orderable", true));
                po.setUpdatedAt(OffsetDateTime.now());
                if (po.getId() == null) paymentOptionMapper.insert(po); else paymentOptionMapper.updateById(po);
            }
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("product", productMapper.selectById(productId));
        res.put("offer", offerMapper.selectById(offerId));
        res.put("payment_options", paymentOptionMapper.selectList(
                new LambdaQueryWrapper<PaymentOption>().eq(PaymentOption::getOfferId, offerId)));
        return res;
    }

    @Transactional
    public void deleteProduct(String id) {
        offerMapper.delete(new LambdaQueryWrapper<Offer>().eq(Offer::getProductId, id));
        planMapper.delete(new LambdaQueryWrapper<Plan>().eq(Plan::getProductId, id));
        productMapper.deleteById(id);
    }

    /** 切换上架/下架（只改 offer.orderable，不动商品）。 */
    public void toggleOffer(String offerId, boolean orderable) {
        Offer o = offerMapper.selectById(offerId);
        if (o == null) throw new ApiException(ErrorCode.NOT_FOUND, "报价不存在");
        o.setOrderable(orderable);
        o.setUnavailableReason(orderable ? null : "管理员手动下架");
        o.setUpdatedAt(OffsetDateTime.now());
        offerMapper.updateById(o);
    }

    // ---------- 帮助中心 ----------
    public Map<String, Object> listArticles(int page, int size, String category) {
        LambdaQueryWrapper<Article> q = new LambdaQueryWrapper<Article>();
        if (category != null && !category.isBlank() && !"all".equals(category)) q.eq(Article::getCategory, category);
        q.orderByAsc(Article::getSortOrder).orderByDesc(Article::getUpdatedAt);
        IPage<Article> p = articleMapper.selectPage(new Page<>(page, size), q);
        return pageResult(p, p.getRecords());
    }

    @Transactional
    public Article saveArticle(Article a) {
        if (a.getSlug() == null || a.getSlug().isBlank() || a.getTitle() == null || a.getTitle().isBlank()) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "slug 与 title 必填");
        }
        Article exist = articleMapper.selectOne(new LambdaQueryWrapper<Article>().eq(Article::getSlug, a.getSlug()));
        Long id;
        if (exist == null) {
            a.setCreatedAt(OffsetDateTime.now());
            a.setUpdatedAt(OffsetDateTime.now());
            if (a.getPublished() == null) a.setPublished(true);
            articleMapper.insert(a);
            id = a.getId();
        } else {
            a.setId(exist.getId());
            a.setUpdatedAt(OffsetDateTime.now());
            articleMapper.updateById(a);
            id = exist.getId();
        }
        return articleMapper.selectById(id);
    }

    @Transactional
    public void deleteArticle(Long id) { articleMapper.deleteById(id); }

    // ---------- 用户 ----------
    public Map<String, Object> listUsers(int page, int size, String keyword) {
        LambdaQueryWrapper<User> q = new LambdaQueryWrapper<User>();
        if (keyword != null && !keyword.isBlank()) q.like(User::getEmail, keyword).or().like(User::getDisplayName, keyword);
        q.orderByDesc(User::getCreatedAt);
        IPage<User> p = userMapper.selectPage(new Page<>(page, size), q);
        List<Map<String, Object>> items = p.getRecords().stream().map(u -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", u.getId()); m.put("email", u.getEmail());
            m.put("display_name", u.getDisplayName()); m.put("role", u.getRole());
            m.put("status", u.getStatus());
            m.put("created_at", u.getCreatedAt() == null ? null : u.getCreatedAt().toString());
            return m;
        }).toList();
        return pageResult(p, items);
    }

    @Transactional
    public Map<String, Object> saveUser(Map<String, Object> body) {
        String email = str(body, "email");
        String password = str(body, "password");
        if (email == null || email.isBlank()) throw new ApiException(ErrorCode.INVALID_PARAM, "邮箱必填");
        email = email.toLowerCase();
        User exist = userMapper.selectOne(new LambdaQueryWrapper<User>().eq(User::getEmail, email));
        User u = exist == null ? new User() : exist;
        u.setEmail(email);
        if (password != null && !password.isBlank()) {
            if (password.length() < 8) throw new ApiException(ErrorCode.WEAK_PASSWORD);
            u.setPasswordHash(passwordEncoder.encode(password));
        }
        if (str(body, "display_name") != null) u.setDisplayName(str(body, "display_name"));
        if (str(body, "role") != null) {
            String role = str(body, "role").toUpperCase();
            if (!List.of("USER", "ADMIN").contains(role)) throw new ApiException(ErrorCode.INVALID_PARAM, "role 非法");
            u.setRole(role);
        } else if (u.getRole() == null) u.setRole("USER");
        if (str(body, "status") != null) u.setStatus(str(body, "status"));
        else if (u.getStatus() == null) u.setStatus("active");
        u.setUpdatedAt(OffsetDateTime.now());
        if (exist == null) { u.setCreatedAt(OffsetDateTime.now()); userMapper.insert(u); }
        else userMapper.updateById(u);
        return Map.of("id", u.getId(), "email", u.getEmail(), "role", u.getRole(), "status", u.getStatus());
    }

    public void toggleUser(Long id, boolean active) {
        User u = userMapper.selectById(id);
        if (u == null) throw new ApiException(ErrorCode.NOT_FOUND, "用户不存在");
        u.setStatus(active ? "active" : "disabled");
        u.setUpdatedAt(OffsetDateTime.now());
        userMapper.updateById(u);
    }

    // ---------- 订单 ----------
    public Map<String, Object> listOrders(int page, int size, String status, String keyword) {
        LambdaQueryWrapper<Order> q = new LambdaQueryWrapper<Order>();
        if (status != null && !status.isBlank() && !"all".equals(status)) q.eq(Order::getOrderStatus, status);
        if (keyword != null && !keyword.isBlank()) {
            q.and(w -> w.like(Order::getOrderNo, keyword).or().like(Order::getContactEmail, keyword));
        }
        q.orderByDesc(Order::getCreatedAt);
        IPage<Order> p = orderMapper.selectPage(new Page<>(page, size), q);
        List<Map<String, Object>> items = p.getRecords().stream().map(o -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", o.getId()); m.put("order_no", o.getOrderNo());
            m.put("email", o.getContactEmail());
            m.put("amount_minor", o.getTotalAmountMinor());
            m.put("order_status", o.getOrderStatus());
            m.put("delivery_status", o.getDeliveryStatus());
            m.put("created_at", o.getCreatedAt() == null ? null : o.getCreatedAt().toString());
            m.put("paid_at", o.getPaidAt() == null ? null : o.getPaidAt().toString());
            return m;
        }).toList();
        return pageResult(p, items);
    }

    public Map<String, Object> orderDetail(Long id) {
        Order o = orderMapper.selectById(id);
        if (o == null) throw new ApiException(ErrorCode.NOT_FOUND, "订单不存在");
        Map<String, Object> m = objectMapper.convertValue(o, Map.class);
        m.put("items", orderItemMapper.selectList(new LambdaQueryWrapper<OrderItem>()
                .eq(OrderItem::getOrderId, id)));
        m.put("status_logs", logMapper.selectList(new LambdaQueryWrapper<OrderStatusLog>()
                .eq(OrderStatusLog::getOrderId, id).orderByAsc(OrderStatusLog::getCreatedAt)));
        m.put("deliveries", deliveryMapper.selectList(new LambdaQueryWrapper<Delivery>()
                .eq(Delivery::getOrderId, id).orderByDesc(Delivery::getId)));
        return m;
    }

    /** 管理员手动标记订单已退款（双状态机：order_status → refunded）。 */
    @Transactional
    public void refundOrder(Long id, String note) {
        Order o = orderMapper.selectById(id);
        if (o == null) throw new ApiException(ErrorCode.NOT_FOUND, "订单不存在");
        if (!"paid".equals(o.getOrderStatus())) throw new ApiException(ErrorCode.INVALID_PARAM, "仅已支付订单可退款");
        String from = o.getOrderStatus();
        o.setOrderStatus("refunded");
        o.setUpdatedAt(OffsetDateTime.now());
        orderMapper.updateById(o);
        logMapper.insert(OrderStatusLog.of(id, from, "refunded", "order", "管理员退款" + (note == null ? "" : "：" + note)));
    }

    // ---------- 卡密 ----------
    public Map<String, Object> listCodes(int page, int size, String offerId) {
        LambdaQueryWrapper<RedeemCode> q = new LambdaQueryWrapper<RedeemCode>();
        if (offerId != null && !offerId.isBlank()) q.eq(RedeemCode::getOfferId, offerId);
        q.orderByDesc(RedeemCode::getId);
        IPage<RedeemCode> p = redeemCodeMapper.selectPage(new Page<>(page, size), q);
        return pageResult(p, p.getRecords());
    }

    /** 批量导入卡密（去重跳过）。 */
    @Transactional
    public Map<String, Object> importCodes(String offerId, List<String> codes) {
        if (offerId == null || offerId.isBlank() || codes == null || codes.isEmpty()) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "offer_id 与卡密列表必填");
        }
        int added = 0, skipped = 0;
        for (String raw : codes) {
            String code = raw == null ? null : raw.trim();
            if (code == null || code.isEmpty()) { skipped++; continue; }
            if (redeemCodeMapper.selectCount(new LambdaQueryWrapper<RedeemCode>()
                    .eq(RedeemCode::getOfferId, offerId).eq(RedeemCode::getCode, code)) > 0) { skipped++; continue; }
            RedeemCode rc = new RedeemCode();
            rc.setOfferId(offerId); rc.setCode(code); rc.setStatus("available");
            rc.setCreatedAt(OffsetDateTime.now());
            redeemCodeMapper.insert(rc); added++;
        }
        return Map.of("added", added, "skipped", skipped);
    }

    // ---------- 工单 ----------
    public List<Ticket> listTickets(String status) {
        LambdaQueryWrapper<Ticket> q = new LambdaQueryWrapper<Ticket>();
        if (status != null && !status.isBlank() && !"all".equals(status)) q.eq(Ticket::getStatus, status);
        q.orderByDesc(Ticket::getCreatedAt);
        return ticketMapper.selectList(q);
    }

    /** 管理端工单详情：包含附件、客服回复和订单号，供打开弹窗查看。 */
    public Map<String, Object> ticketDetail(Long id) {
        Ticket t = ticketMapper.selectById(id);
        if (t == null) throw new ApiException(ErrorCode.NOT_FOUND, "工单不存在");

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("order_id", t.getOrderId());
        String orderNo = null;
        if (t.getOrderId() != null) {
            Order order = orderMapper.selectById(t.getOrderId());
            orderNo = order == null ? null : order.getOrderNo();
        }
        m.put("order_no", orderNo);
        m.put("contact", t.getContact());
        m.put("requirement", t.getRequirement());
        m.put("status", t.getStatus());
        m.put("assignee", t.getAssignee());
        m.put("created_at", t.getCreatedAt());
        m.put("updated_at", t.getUpdatedAt());
        m.put("attachments", ticketAttachmentMapper.selectList(new LambdaQueryWrapper<TicketAttachment>()
                        .eq(TicketAttachment::getTicketId, id).orderByAsc(TicketAttachment::getId))
                .stream().map(a -> {
                    Map<String, Object> am = new LinkedHashMap<>();
                    am.put("id", a.getId());
                    am.put("file_name", a.getFileName());
                    am.put("file_url", a.getFileUrl());
                    am.put("file_size", a.getFileSize());
                    return am;
                }).toList());
        m.put("replies", ticketReplyMapper.selectList(new LambdaQueryWrapper<TicketReply>()
                        .eq(TicketReply::getTicketId, id).orderByAsc(TicketReply::getId))
                .stream().map(r -> {
                    Map<String, Object> rm = new LinkedHashMap<>();
                    rm.put("id", r.getId());
                    rm.put("author", r.getAuthor());
                    rm.put("role", r.getRole() == null ? "admin" : r.getRole());
                    rm.put("content", r.getContent());
                    rm.put("created_at", r.getCreatedAt());
                    return rm;
                }).toList());
        return m;
    }

    /** 管理端回复工单；首次回复自动把待处理/待接单流转为处理中。 */
    @Transactional
    public void replyTicket(Long id, String content, String author) {
        if (content == null || content.isBlank()) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "回复内容不能为空");
        }
        Ticket t = ticketMapper.selectById(id);
        if (t == null) throw new ApiException(ErrorCode.NOT_FOUND, "工单不存在");
        if ("done".equals(t.getStatus())) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "工单已由用户关闭，无法继续回复");
        }
        TicketReply r = new TicketReply();
        r.setTicketId(id);
        r.setAuthor(author == null || author.isBlank() ? "管理员" : author.trim());
        r.setRole("admin");
        r.setContent(content.trim());
        r.setCreatedAt(OffsetDateTime.now());
        ticketReplyMapper.insert(r);
        if ("pending".equals(t.getStatus()) || "open".equals(t.getStatus())) {
            t.setStatus("processing");
            t.setUpdatedAt(OffsetDateTime.now());
            ticketMapper.updateById(t);
        }
    }

    public void updateTicket(Long id, String status, String assignee) {
        Ticket t = ticketMapper.selectById(id);
        if (t == null) throw new ApiException(ErrorCode.NOT_FOUND, "工单不存在");
        if (status != null) {
            Set<String> allowedStatuses = Set.of("pending", "open", "processing", "done", "closed", "cancelled");
            if (!allowedStatuses.contains(status)) {
                throw new ApiException(ErrorCode.INVALID_PARAM, "无效的工单状态");
            }
            if ("done".equals(status) || "closed".equals(status)) {
                throw new ApiException(ErrorCode.INVALID_PARAM, "工单只能由用户关闭");
            }
            if ("done".equals(t.getStatus())) {
                throw new ApiException(ErrorCode.INVALID_PARAM, "工单已由用户关闭，不能修改状态");
            }
            t.setStatus(status);
        }
        if (assignee != null) t.setAssignee(assignee);
        t.setUpdatedAt(OffsetDateTime.now());
        ticketMapper.updateById(t);
    }

    // ---------- 工具 ----------
    private Map<String, Object> pageResult(IPage<?> p, List<?> items) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("items", items);
        m.put("total", p.getTotal());
        m.put("page", p.getCurrent());
        m.put("size", p.getSize());
        m.put("pages", p.getPages());
        return m;
    }

    private static String str(Map<?, ?> m, String key) {
        Object v = m.get(key);
        return v == null ? null : String.valueOf(v);
    }
    private static long longVal(Map<?, ?> m, String key, long def) {
        Object v = m.get(key);
        if (v == null) return def;
        try { return Long.parseLong(String.valueOf(v)); } catch (Exception e) { return def; }
    }
    private static int intVal(Map<?, ?> m, String key, int def) {
        return (int) longVal(m, key, def);
    }
    private static boolean boolVal(Map<?, ?> m, String key, boolean def) {
        Object v = m.get(key);
        if (v == null) return def;
        if (v instanceof Boolean b) return b;
        return Boolean.parseBoolean(String.valueOf(v));
    }
    private String jsonStr(Object v, String def) {
        if (v == null) return def;
        try { return objectMapper.writeValueAsString(v); } catch (Exception e) { return def; }
    }
}
