package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/** 商品规格：同一 offer 下的可选地区 / 套餐，独立价格与库存。 */
@Data
@TableName("offer_variants")
public class OfferVariant {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String offerId;
    private String name;
    private String sku;
    private Long priceMinor;
    private Long listPriceMinor;
    private String stockStatus;
    private Integer stockQty;
    private Boolean orderable;
    @TableField("attributes_json")
    private String attributesJson;
    private Integer version;
    private Integer sortOrder;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
