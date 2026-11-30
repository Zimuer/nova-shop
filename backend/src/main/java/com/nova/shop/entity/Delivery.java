package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("deliveries")
public class Delivery {
    private Long id;
    private Long orderId;
    private String deliveryMode;
    private String deliveryMethod;
    private String status;
    @com.baomidou.mybatisplus.annotation.TableField("payload_json")
    private String payloadJson;
    private Integer retryCount;
    private String lastError;
    private OffsetDateTime deliveredAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
