package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("products")
public class Product {
    @TableId(type = IdType.INPUT) private String id;
    @TableField("category_id") private String categoryId;
    private String name;
    @TableField("name_en") private String nameEn;
    private String sku;
    private String slug;
    private String kind;
    private String description;
    @TableField("image_url") private String imageUrl;
    private String status;
    @TableField("created_at") private OffsetDateTime createdAt;
    @TableField("updated_at") private OffsetDateTime updatedAt;
}
