package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;

@Data
@TableName("order_status_logs")
public class OrderStatusLog {
    private Long id;
    private Long orderId;
    private String fromStatus;
    private String toStatus;
    private String domain;
    private String operator;
    private String note;
    private String requestId;
    private OffsetDateTime createdAt;

    public static OrderStatusLog of(Long orderId, String from, String to, String domain, String note) {
        OrderStatusLog l = new OrderStatusLog();
        l.setOrderId(orderId);
        l.setFromStatus(from);
        l.setToStatus(to);
        l.setDomain(domain);
        l.setOperator("system");
        l.setNote(note);
        l.setRequestId(com.nova.shop.common.RequestContext.get());
        return l;
    }
}
