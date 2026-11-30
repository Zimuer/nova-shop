package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/** 图片验证码。 */
@Data
@TableName("captcha_codes")
public class CaptchaCode {
    @TableId(type = com.baomidou.mybatisplus.annotation.IdType.INPUT)
    private String id;
    private String code;
    private OffsetDateTime expiresAt;
    private Boolean used;
    private OffsetDateTime createdAt;
}
