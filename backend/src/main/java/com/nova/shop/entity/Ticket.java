package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("tickets")
public class Ticket {
    private Long id;
    private Long orderId;
    private String contact;
    private String requirement;
    private String status;
    private String assignee;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    /** 用户最近查看时间，用于统计未读客服回复。 */
    private OffsetDateTime userLastViewedAt;
}
