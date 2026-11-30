package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("offers")
public class Offer {
    @TableId(type = IdType.INPUT) private String id;
    @TableField("product_id") private String productId;
    @TableField("plan_id") private String planId;
    @TableField("category_id") private String categoryId;
    private String flow;
    @TableField("delivery_method") private String deliveryMethod;
    @TableField("delivery_mode") private String deliveryMode;
    @TableField("list_price_minor") private Long listPriceMinor;
    @TableField("price_minor") private Long priceMinor;
    private String currency;
    @TableField("price_tier") private String priceTier;
    @TableField("max_quantity") private Integer maxQuantity;
    private Boolean orderable;
    @TableField("unavailable_reason") private String unavailableReason;
    @TableField("sold_count") private Integer soldCount;
    private String badge;
    private Boolean featured;
    @TableField("created_at") private OffsetDateTime createdAt;
    @TableField("updated_at") private OffsetDateTime updatedAt;
}
