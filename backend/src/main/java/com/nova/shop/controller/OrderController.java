package com.nova.shop.controller;

import com.nova.shop.common.R;
import com.nova.shop.dto.CreateOrderReq;
import com.nova.shop.dto.DeliveryReq;
import com.nova.shop.service.OrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    /** POST /api/v1/orders —— 创建订单（版本校验 + 快照 + token） */
    @PostMapping
    public R<Map<String, Object>> create(@Valid @RequestBody CreateOrderReq req) {
        return R.ok(orderService.create(req));
    }

    /** GET /api/v1/orders/mine —— 我的订单（JWT 登录态，无需 token 参数） */
    @GetMapping("/mine")
    public R<Map<String, Object>> mine(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String status) {
        return R.ok(orderService.mine(page, size, status));
    }

    /** GET /api/v1/orders/lookup?email= —— 邮箱查询最近 30 天订单 */
    @GetMapping("/lookup")
    public R<Map<String, Object>> lookup(@RequestParam String email) {
        return R.ok(orderService.lookup(email));
    }

    /** GET /api/v1/orders/:no?t=token —— 查询订单（token 鉴权） */
    @GetMapping("/{no}")
    public R<Map<String, Object>> get(@PathVariable String no,
                                      @RequestParam(value = "t", required = false) String token) {
        return R.ok(orderService.get(no, token));
    }

    /** POST /api/v1/orders/:no/pay —— 演示：模拟支付成功 */
    @PostMapping("/{no}/pay")
    public R<Map<String, Object>> pay(@PathVariable String no) {
        return R.ok(orderService.simulatePay(no));
    }

    /** POST /api/v1/orders/:no/deliver —— 提交交付信息 / 领取卡密 */
    @PostMapping("/{no}/deliver")
    public R<Map<String, Object>> deliver(@PathVariable String no,
                                          @RequestBody(required = false) DeliveryReq req) {
        return R.ok(orderService.deliver(no, req));
    }
}
