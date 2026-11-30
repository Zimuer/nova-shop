package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/** 图文使用教程。 */
@Data
@TableName("tutorials")
public class Tutorial {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String slug;
    private String category;
    private String title;
    private String summary;
    private String coverUrl;
    @TableField("steps_json")
    private String stepsJson;
    private Boolean published;
    private Integer sortOrder;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
