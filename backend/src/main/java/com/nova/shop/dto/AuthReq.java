package com.nova.shop.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/** 注册 / 登录共用请求体。 */
@Data
public class AuthReq {
    @NotBlank(message = "请填写邮箱")
    @Email(message = "请填写有效的邮箱地址")
    private String email;

    @NotBlank(message = "请填写密码")
    // 登录不限制长度（管理员密码可能较短）；注册强度在 AuthService.register 中单独校验
    private String password;

    /** 仅注册用：显示名，可空 */
    private String displayName;

    /** 图片验证码：id 与用户输入 */
    private String captchaId;
    private String captchaCode;

    /** 记住我：延长 JWT 有效期 */
    private Boolean remember;
}
