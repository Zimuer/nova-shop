package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * 映射数据库视图 v_offers。JSONB 字段以 String 接收，在 DTO 层用 Jackson 解析。
 */
@Data
@TableName("v_offers")
public class VOffer {
    private String id;
    private String flow;
    private String deliveryMethod;
    private String deliveryMode;

    private Long listPriceMinor;
    private Long priceMinor;
    private String currency;
    private String payCurrency;
    private String priceTier;
    private Integer maxQuantity;
    private Boolean orderable;
    private String unavailableReason;
    private Integer soldCount;
    private String badge;
    private Boolean featured;
    private String term;
    private String specText;

    @TableField("service_notes_json")
    private String serviceNotesJson;

    private String buyerRequirements;
    private String buyerRequirementsEn;
    private Integer afterSalesDays;
    private String afterSalesTerms;
    private String afterSalesTermsEn;

    @TableField("product")
    private String productJson;
    @TableField("plan")
    private String planJson;
    @TableField("category")
    private String categoryJson;
    @TableField("specs")
    private String specsJson;
    @TableField("includes")
    private String includesJson;
    @TableField("payment_options")
    private String paymentOptionsJson;

    private Integer offerVersion;
    private OffsetDateTime updatedAt;
}
