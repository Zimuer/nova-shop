package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.entity.Coupon;
import com.nova.shop.entity.UserCoupon;
import com.nova.shop.mapper.CouponMapper;
import com.nova.shop.mapper.UserCouponMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 优惠券：注册自动发券、结算自动选最优、后台管理。 */
@Service
@RequiredArgsConstructor
public class CouponService {

    private final CouponMapper couponMapper;
    private final UserCouponMapper userCouponMapper;

    /** 注册后发放新人券（幂等）。 */
    @Transactional
    public void issueWelcomeCoupons(Long userId) {
        for (String code : List.of("NEW50", "NEW100")) {
            Coupon c = couponMapper.selectOne(new LambdaQueryWrapper<Coupon>().eq(Coupon::getCode, code).last("LIMIT 1"));
            if (c == null) continue;
            long exists = userCouponMapper.selectCount(new LambdaQueryWrapper<UserCoupon>()
                    .eq(UserCoupon::getUserId, userId).eq(UserCoupon::getCouponId, c.getId()));
            if (exists > 0) continue;
            UserCoupon uc = new UserCoupon();
            uc.setUserId(userId);
            uc.setCouponId(c.getId());
            uc.setStatus("unused");
            uc.setClaimedAt(OffsetDateTime.now());
            userCouponMapper.insert(uc);
        }
    }

    /** 当前用户可用券。 */
    public List<Map<String, Object>> mine(Long userId) {
        List<UserCoupon> ucs = userCouponMapper.selectList(new LambdaQueryWrapper<UserCoupon>()
                .eq(UserCoupon::getUserId, userId).eq(UserCoupon::getStatus, "unused"));
        List<Map<String, Object>> out = new ArrayList<>();
        OffsetDateTime now = OffsetDateTime.now();
        for (UserCoupon uc : ucs) {
            Coupon c = couponMapper.selectById(uc.getCouponId());
            if (c == null || !Boolean.TRUE.equals(c.getEnabled())) continue;
            if (c.getValidFrom() != null && c.getValidFrom().isAfter(now)) continue;
            OffsetDateTime expiry = effectiveUntil(c, uc);
            if (expiry != null && expiry.isBefore(now)) continue;
            out.add(view(c, uc, expiry));
        }
        return out;
    }

    /** 校验券码，返回可抵扣金额。 */
    public Map<String, Object> validate(String code, long amountMinor, Long userId, String offerId) {
        Map<String, Object> fail = new LinkedHashMap<>();
        fail.put("valid", false);
        fail.put("discount_minor", 0);
        if (code == null || code.isBlank()) {
            fail.put("message", "请输入优惠码");
            return fail;
        }
        Coupon c = couponMapper.selectOne(new LambdaQueryWrapper<Coupon>()
                .eq(Coupon::getCode, code.trim().toUpperCase()).last("LIMIT 1"));
        if (c == null || !Boolean.TRUE.equals(c.getEnabled())) {
            fail.put("message", "优惠码无效");
            return fail;
        }
        OffsetDateTime now = OffsetDateTime.now();
        if (c.getValidFrom() != null && c.getValidFrom().isAfter(now)) {
            fail.put("message", "优惠码尚未生效");
            return fail;
        }
        OffsetDateTime until = effectiveUntil(c, null);
        if (until != null && until.isBefore(now)) {
            fail.put("message", "优惠码已过期");
            return fail;
        }
        if (c.getMinSpendMinor() != null && amountMinor < c.getMinSpendMinor()) {
            fail.put("message", "未达到使用门槛");
            return fail;
        }
        if (c.getScopeOfferId() != null && !c.getScopeOfferId().isBlank()
                && offerId != null && !c.getScopeOfferId().equals(offerId)) {
            fail.put("message", "该优惠码不适用于此商品");
            return fail;
        }
        UserCoupon held = null;
        if (userId != null) {
            held = userCouponMapper.selectOne(new LambdaQueryWrapper<UserCoupon>()
                    .eq(UserCoupon::getUserId, userId).eq(UserCoupon::getCouponId, c.getId())
                    .eq(UserCoupon::getStatus, "unused").last("LIMIT 1"));
            if (held == null) {
                fail.put("message", "你没有这张优惠券");
                return fail;
            }
            OffsetDateTime heldUntil = effectiveUntil(c, held);
            if (heldUntil != null && heldUntil.isBefore(now)) {
                fail.put("message", "优惠券已过期");
                return fail;
            }
        }
        long discount = discountOf(c, amountMinor);
        Map<String, Object> ok = new LinkedHashMap<>();
        ok.put("valid", true);
        ok.put("code", c.getCode());
        ok.put("title", c.getTitle());
        ok.put("discount_minor", discount);
        ok.put("coupon_id", c.getId());
        ok.put("user_coupon_id", held == null ? null : held.getId());
        ok.put("message", "已抵扣 ¥" + String.format(java.util.Locale.ROOT, "%.2f", discount / 100.0));
        return ok;
    }

    /** 登录用户不填券码时，自动选择抵扣最多的券。 */
    public Map<String, Object> autoBest(Long userId, long amountMinor, String offerId) {
        Map<String, Object> best = null;
        if (userId == null) return best;
        for (Map<String, Object> c : mine(userId)) {
            Map<String, Object> r = validate(String.valueOf(c.get("code")), amountMinor, userId, offerId);
            if (Boolean.TRUE.equals(r.get("valid"))
                    && (best == null || (long) r.get("discount_minor") > (long) best.get("discount_minor"))) {
                best = r;
            }
        }
        return best;
    }

    @Transactional
    public void consume(Long userCouponId, Long orderId) {
        if (userCouponId == null) return;
        UserCoupon uc = userCouponMapper.selectById(userCouponId);
        if (uc == null) return;
        uc.setStatus("used");
        uc.setUsedAt(OffsetDateTime.now());
        uc.setOrderId(orderId);
        userCouponMapper.updateById(uc);
        Coupon c = couponMapper.selectById(uc.getCouponId());
        if (c != null) {
            c.setUsedCount((c.getUsedCount() == null ? 0 : c.getUsedCount()) + 1);
            couponMapper.updateById(c);
        }
    }

    public List<Map<String, Object>> adminList() {
        return couponMapper.selectList(new LambdaQueryWrapper<Coupon>().orderByDesc(Coupon::getId))
                .stream().map(c -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", c.getId());
                    m.put("code", c.getCode());
                    m.put("title", c.getTitle());
                    m.put("type", c.getType());
                    m.put("amount_minor", c.getAmountMinor());
                    m.put("max_discount_minor", c.getMaxDiscountMinor());
                    m.put("min_spend_minor", c.getMinSpendMinor());
                    m.put("valid_from", c.getValidFrom());
                    m.put("valid_until", c.getValidUntil());
                    m.put("total_limit", c.getTotalLimit());
                    m.put("used_count", c.getUsedCount());
                    m.put("per_user_limit", c.getPerUserLimit());
                    m.put("scope_offer_id", c.getScopeOfferId());
                    m.put("enabled", c.getEnabled());
                    return m;
                }).toList();
    }

    @Transactional
    public Map<String, Object> adminSave(Map<String, Object> body) {
        Coupon c = new Coupon();
        Object id = body.get("id");
        if (id != null) c.setId(Long.valueOf(String.valueOf(id)));
        c.setCode(String.valueOf(body.get("code")).trim().toUpperCase());
        c.setTitle(String.valueOf(body.getOrDefault("title", c.getCode())));
        c.setType(String.valueOf(body.getOrDefault("type", "fixed")));
        c.setAmountMinor(longOf(body.get("amount_minor"), 0));
        c.setMaxDiscountMinor(longOf(body.get("max_discount_minor"), 0));
        c.setMinSpendMinor(longOf(body.get("min_spend_minor"), 0));
        c.setValidFrom(parseDate(body.get("valid_from")));
        c.setValidUntil(parseDate(body.get("valid_until")));
        c.setTotalLimit(intOf(body.get("total_limit"), -1));
        c.setPerUserLimit(intOf(body.get("per_user_limit"), 1));
        c.setScopeOfferId(body.get("scope_offer_id") == null ? null : String.valueOf(body.get("scope_offer_id")));
        c.setEnabled(body.get("enabled") == null || Boolean.parseBoolean(String.valueOf(body.get("enabled"))));
        c.setUpdatedAt(OffsetDateTime.now());
        if (c.getId() == null) {
            c.setUsedCount(0);
            c.setCreatedAt(OffsetDateTime.now());
            couponMapper.insert(c);
        } else {
            couponMapper.updateById(c);
        }
        return Map.of("id", c.getId());
    }

    public void delete(Long id) { couponMapper.deleteById(id); }

    /** 新人券从领取时算 7 天，其余券用模板有效期。 */
    private static OffsetDateTime effectiveUntil(Coupon c, UserCoupon uc) {
        if ((c.getCode() != null && c.getCode().startsWith("NEW")) && uc != null && uc.getClaimedAt() != null) {
            return uc.getClaimedAt().plusDays(7);
        }
        return c.getValidUntil();
    }

    private static Map<String, Object> view(Coupon c, UserCoupon uc, OffsetDateTime expiry) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("user_coupon_id", uc.getId());
        m.put("code", c.getCode());
        m.put("title", c.getTitle());
        m.put("type", c.getType());
        m.put("amount_minor", c.getAmountMinor());
        m.put("min_spend_minor", c.getMinSpendMinor());
        m.put("expires_at", expiry);
        m.put("status", uc.getStatus());
        return m;
    }

    private static long discountOf(Coupon c, long amount) {
        if ("percent".equals(c.getType())) {
            long d = amount * (c.getAmountMinor() == null ? 0 : c.getAmountMinor()) / 100;
            if (c.getMaxDiscountMinor() != null && c.getMaxDiscountMinor() > 0) d = Math.min(d, c.getMaxDiscountMinor());
            return d;
        }
        return c.getAmountMinor() == null ? 0 : Math.min(c.getAmountMinor(), amount);
    }

    private static long longOf(Object o, long d) { return o == null || String.valueOf(o).isBlank() ? d : Long.parseLong(String.valueOf(o)); }
    private static int intOf(Object o, int d) { return o == null || String.valueOf(o).isBlank() ? d : Integer.parseInt(String.valueOf(o)); }
    private static OffsetDateTime parseDate(Object o) {
        if (o == null || String.valueOf(o).isBlank()) return null;
        try { return OffsetDateTime.parse(String.valueOf(o)); } catch (Exception e) { return null; }
    }
}
