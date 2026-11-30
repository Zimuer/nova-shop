package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("payment_options")
public class PaymentOption {
    private Long id;
    private String offerId;
    private String method;
    private Long priceMinor;
    private Long listPriceMinor;
    private Long usdtMinor;
    private Long usdtFeeMinor;
    private String activationRegion;
    private Integer version;
    private Boolean orderable;
    private String unavailableReason;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
