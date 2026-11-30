package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("orders")
public class Order {
    private Long id;
    private String orderNo;
    @com.baomidou.mybatisplus.annotation.TableField("user_id")
    private Long userId;
    private String contactEmail;
    private Long totalAmountMinor;
    private String currency;

    @com.baomidou.mybatisplus.annotation.TableField("product_snapshot_json")
    private String productSnapshotJson;
    @com.baomidou.mybatisplus.annotation.TableField("price_snapshot_json")
    private String priceSnapshotJson;

    private String orderStatus;
    private String deliveryStatus;
    private String accessTokenHash;
    private OffsetDateTime tokenExpiresAt;
    private OffsetDateTime expiresAt;
    private OffsetDateTime paidAt;
    private OffsetDateTime deliveredAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
