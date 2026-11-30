package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/** 工单附件（图片 / 视频）。 */
@Data
@TableName("ticket_attachments")
public class TicketAttachment {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long ticketId;
    private String fileName;
    private String fileUrl;
    private Long fileSize;
    private OffsetDateTime createdAt;
}
