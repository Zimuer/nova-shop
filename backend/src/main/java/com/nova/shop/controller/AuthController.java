package com.nova.shop.controller;

import com.nova.shop.common.R;
import com.nova.shop.dto.AuthReq;
import com.nova.shop.security.SecurityHelper;
import com.nova.shop.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** 认证接口：注册、登录、当前用户。 */
@RestController
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final com.nova.shop.service.CaptchaService captchaService;

    /** POST /api/v1/auth/register —— 注册前台用户 */
    @PostMapping("/api/v1/auth/register")
    public R<Map<String, Object>> register(@Valid @RequestBody AuthReq req) {
        return R.ok(authService.register(req));
    }

    /** POST /api/v1/auth/login —— 登录（用户/管理员通用） */
    @PostMapping("/api/v1/auth/login")
    public R<Map<String, Object>> login(@Valid @RequestBody AuthReq req) {
        return R.ok(authService.login(req));
    }

    /** GET /api/v1/auth/captcha —— 图片验证码（SVG） */
    @GetMapping("/api/v1/auth/captcha")
    public R<Map<String, Object>> captcha() {
        return R.ok(captchaService.generate());
    }

    /** POST /api/v1/auth/forgot-password —— 演示环境直接返回重置令牌 */
    @PostMapping("/api/v1/auth/forgot-password")
    public R<Map<String, Object>> forgotPassword(@RequestBody Map<String, Object> body) {
        return R.ok(authService.forgotPassword(String.valueOf(body.getOrDefault("email", ""))));
    }

    /** POST /api/v1/auth/reset-password —— 使用令牌设置新密码 */
    @PostMapping("/api/v1/auth/reset-password")
    public R<Map<String, Object>> resetPassword(@RequestBody Map<String, Object> body) {
        return R.ok(authService.resetPassword(
                String.valueOf(body.getOrDefault("token", "")),
                String.valueOf(body.getOrDefault("password", ""))));
    }

    /** GET /api/v1/auth/me —— 当前用户（需 JWT） */
    @GetMapping("/api/v1/auth/me")
    public R<Map<String, Object>> me() {
        return R.ok(authService.me(SecurityHelper.requireUserId()));
    }
}
