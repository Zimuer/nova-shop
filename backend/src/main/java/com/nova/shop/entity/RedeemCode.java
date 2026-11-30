package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("redeem_codes")
public class RedeemCode {
    private Long id;
    private String offerId;
    private String code;
    private String status;
    private Long orderId;
    private OffsetDateTime lockedAt;
    private OffsetDateTime usedAt;
    private OffsetDateTime createdAt;
}
