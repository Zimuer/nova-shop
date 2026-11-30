package com.nova.shop.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/** 密码重置令牌。 */
@Data
@TableName("password_resets")
public class PasswordReset {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long userId;
    private String token;
    private OffsetDateTime expiresAt;
    private Boolean used;
    private OffsetDateTime createdAt;
}
