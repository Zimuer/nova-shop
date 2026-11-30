package com.nova.shop.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class CreateOrderReq {
    @NotBlank(message = "缺少商品 ID")
    private String offerId;

    @NotBlank(message = "缺少支付方式")
    private String method;

    @NotBlank(message = "请填写联系邮箱")
    @Email(message = "请填写有效的联系邮箱")
    private String email;

    /** 前端看到的报价版本号，服务端校验，不一致 → PRICE_CHANGED */
    @NotNull(message = "缺少报价版本号")
    private Integer offerVersion;

    private Integer quantity = 1;

    /** 选中的商品规格 ID（可空：无规格商品沿用原报价） */
    private Long variantId;

    /** 优惠券码（可空：登录用户不传时自动选最优） */
    private String couponCode;
}
