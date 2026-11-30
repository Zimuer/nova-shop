package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("order_items")
public class OrderItem {
    private Long id;
    private Long orderId;
    private String offerId;
    private String productSnapshot;
    private String planSnapshot;
    private String method;
    private Long unitPriceMinor;
    private Integer offerVersion;
    private Integer quantity;
    private Long totalMinor;
    private OffsetDateTime createdAt;
}
