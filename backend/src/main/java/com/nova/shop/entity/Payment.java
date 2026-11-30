package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("payments")
public class Payment {
    private Long id;
    private Long orderId;
    private String method;
    private Long amountMinor;
    private String currency;
    private String status;
    private String tradeNo;
    private String qrCodeUrl;
    private String payParamsJson;
    private String gatewayTxid;
    private String chainAddress;
    private String chainTxid;
    private Integer confirmations;
    private OffsetDateTime expireAt;
    private OffsetDateTime paidAt;
    private OffsetDateTime createdAt;
}
