package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("articles")
public class Article {
    private Long id;
    private String slug;
    private String category;
    private String title;
    private String titleEn;
    private String summary;
    private String contentMd;
    @com.baomidou.mybatisplus.annotation.TableField("content_json")
    private String contentJson;
    private Boolean published;
    private Integer sortOrder;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
