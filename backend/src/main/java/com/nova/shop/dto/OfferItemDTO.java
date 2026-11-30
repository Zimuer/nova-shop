package com.nova.shop.dto;

import lombok.Data;

import java.util.List;
import java.util.Map;

/** 商品列表项，字段名与前端 mock item 完全一致。 */
@Data
public class OfferItemDTO {
    private String id;
    private Map<String, Object> product;
    private Map<String, Object> plan;
    private Map<String, Object> category;

    private String kind;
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
    private Integer offerVersion;

    private Integer soldCount;
    private String badge;
    private Boolean featured;
    private String term;
    private String specText;
    private List<List<String>> specs;
    private List<String> includes;
    private String buyerRequirements;
    private String buyerRequirementsEn;
    private Integer afterSalesDays;
    private String afterSalesTerms;
    private String afterSalesTermsEn;
    private List<Map<String, String>> serviceNotes;

    private List<Map<String, Object>> paymentOptions;
    private List<Map<String, Object>> variants;

    /** 前端 DTO 没有 kind，从 product 里的 kind 补（视图未直接给），由组装层填充。 */
    public void setKindFromProduct(Map<String, Object> product) {
        // 占位：kind 由服务层根据 category 推断，见 OfferService
    }
}
