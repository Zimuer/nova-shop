package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("plans")
public class Plan {
    @TableId(type = IdType.INPUT) private String id;
    @TableField("product_id") private String productId;
    private String name;
    private String slug;
    @TableField("duration_value") private Integer durationValue;
    @TableField("duration_unit") private String durationUnit;
    private String region;
    @TableField("specs_json") private String specsJson;
    @TableField("includes_json") private String includesJson;
    @TableField("buyer_requirements") private String buyerRequirements;
    @TableField("after_sales_days") private Integer afterSalesDays;
    @TableField("created_at") private OffsetDateTime createdAt;
    @TableField("updated_at") private OffsetDateTime updatedAt;
}
