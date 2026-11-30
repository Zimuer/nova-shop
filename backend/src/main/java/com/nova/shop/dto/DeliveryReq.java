package com.nova.shop.dto;

import lombok.Data;

@Data
public class DeliveryReq {
    private String account;      // activation 模式
    private String contact;      // manual 模式
    private String requirement;  // manual 模式
}
