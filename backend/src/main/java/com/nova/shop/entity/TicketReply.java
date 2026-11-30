package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("ticket_replies")
public class TicketReply {
    private Long id;
    private Long ticketId;
    private String author;
    private String content;
    /** admin=客服回复，user=用户追加回复。 */
    private String role;
    private OffsetDateTime createdAt;
}
