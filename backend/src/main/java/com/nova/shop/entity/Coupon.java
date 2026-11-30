package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/** 优惠券模板。 */
@Data
@TableName("coupons")
public class Coupon {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String code;
    private String title;
    private String type;
    private Long amountMinor;
    private Long maxDiscountMinor;
    private Long minSpendMinor;
    private OffsetDateTime validFrom;
    private OffsetDateTime validUntil;
    private Integer totalLimit;
    private Integer usedCount;
    private Integer perUserLimit;
    private String scopeOfferId;
    private Boolean enabled;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
