package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("payment_callbacks")
public class PaymentCallback {
    private Long id;
    private String method;
    private String rawBody;
    private String signature;
    private Boolean verified;
    private String idempotencyKey;
    private Boolean amountCheck;
    private String processStatus;
    private String errorMessage;
    private OffsetDateTime createdAt;
}
