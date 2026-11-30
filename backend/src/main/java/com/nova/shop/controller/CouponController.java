package com.nova.shop.controller;

import com.nova.shop.common.R;
import com.nova.shop.security.SecurityHelper;
import com.nova.shop.service.CouponService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** 前台优惠券接口。 */
@RestController
@RequestMapping("/api/v1/coupons")
@RequiredArgsConstructor
public class CouponController {

    private final CouponService couponService;

    @GetMapping("/mine")
    public R<Map<String, Object>> mine() {
        return R.ok(Map.of("items", couponService.mine(SecurityHelper.requireUserId())));
    }

    @PostMapping("/validate")
    public R<Map<String, Object>> validate(@RequestBody Map<String, Object> body) {
        Object uid = SecurityHelper.current() == null ? null : SecurityHelper.requireUserId();
        long amount = body.get("amount_minor") == null ? 0 : Long.parseLong(String.valueOf(body.get("amount_minor")));
        String code = body.get("code") == null ? null : String.valueOf(body.get("code"));
        String offerId = body.get("offer_id") == null ? null : String.valueOf(body.get("offer_id"));
        return R.ok(couponService.validate(code, amount, uid == null ? null : Long.valueOf(String.valueOf(uid)), offerId));
    }
}
