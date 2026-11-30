package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.dto.AuthReq;
import com.nova.shop.entity.User;
import com.nova.shop.mapper.UserMapper;
import com.nova.shop.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final CaptchaService captchaService;
    private final CouponService couponService;
    private final com.nova.shop.mapper.PasswordResetMapper passwordResetMapper;

    /** 注册前台用户。 */
    @Transactional
    public Map<String, Object> register(AuthReq req) {
        captchaService.verify(req.getCaptchaId(), req.getCaptchaCode());
        if (req.getPassword() == null || req.getPassword().length() < 8) {
            throw new ApiException(ErrorCode.WEAK_PASSWORD);
        }
        String email = req.getEmail().trim().toLowerCase();
        if (userMapper.selectCount(new LambdaQueryWrapper<User>().eq(User::getEmail, email)) > 0) {
            throw new ApiException(ErrorCode.EMAIL_EXISTS);
        }
        User u = new User();
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode(req.getPassword()));
        u.setDisplayName(req.getDisplayName() == null || req.getDisplayName().isBlank()
                ? email.substring(0, email.indexOf('@')) : req.getDisplayName().trim());
        u.setRole("USER");
        u.setStatus("active");
        u.setCreatedAt(OffsetDateTime.now());
        u.setUpdatedAt(OffsetDateTime.now());
        userMapper.insert(u);
        couponService.issueWelcomeCoupons(u.getId());
        log.info("新用户注册: {}", email);
        return tokenView(u, Boolean.TRUE.equals(req.getRemember()));
    }

    /** 登录：校验密码 + 状态，签发 JWT。 */
    public Map<String, Object> login(AuthReq req) {
        captchaService.verify(req.getCaptchaId(), req.getCaptchaCode());
        String email = req.getEmail().trim().toLowerCase();
        User u = userMapper.selectOne(new LambdaQueryWrapper<User>()
                .eq(User::getEmail, email).last("LIMIT 1"));
        if (u == null || !passwordEncoder.matches(req.getPassword(), u.getPasswordHash())) {
            throw new ApiException(ErrorCode.BAD_CREDENTIALS);
        }
        if (!u.isActive()) throw new ApiException(ErrorCode.USER_DISABLED);
        return tokenView(u, Boolean.TRUE.equals(req.getRemember()));
    }

    /** 忘记密码：演示环境直接返回重置令牌（真实环境应发邮件）。 */
    @Transactional
    public Map<String, Object> forgotPassword(String email) {
        User u = userMapper.selectOne(new LambdaQueryWrapper<User>()
                .eq(User::getEmail, email == null ? "" : email.trim().toLowerCase()).last("LIMIT 1"));
        if (u == null) throw new ApiException(ErrorCode.NOT_FOUND, "该邮箱尚未注册");
        String token = java.util.UUID.randomUUID().toString().replace("-", "");
        com.nova.shop.entity.PasswordReset r = new com.nova.shop.entity.PasswordReset();
        r.setUserId(u.getId());
        r.setToken(token);
        r.setExpiresAt(OffsetDateTime.now().plusMinutes(30));
        r.setUsed(false);
        r.setCreatedAt(OffsetDateTime.now());
        passwordResetMapper.insert(r);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("reset_token", token);
        m.put("expires_in", 1800);
        m.put("demo", true);
        return m;
    }

    /** 使用重置令牌设置新密码。 */
    @Transactional
    public Map<String, Object> resetPassword(String token, String password) {
        if (password == null || password.length() < 8) throw new ApiException(ErrorCode.WEAK_PASSWORD);
        com.nova.shop.entity.PasswordReset r = passwordResetMapper.selectOne(
                new LambdaQueryWrapper<com.nova.shop.entity.PasswordReset>()
                        .eq(com.nova.shop.entity.PasswordReset::getToken, token).last("LIMIT 1"));
        if (r == null || Boolean.TRUE.equals(r.getUsed()) || r.getExpiresAt().isBefore(OffsetDateTime.now())) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "重置链接无效或已过期");
        }
        User u = userMapper.selectById(r.getUserId());
        if (u == null) throw new ApiException(ErrorCode.NOT_FOUND, "用户不存在");
        u.setPasswordHash(passwordEncoder.encode(password));
        u.setUpdatedAt(OffsetDateTime.now());
        userMapper.updateById(u);
        r.setUsed(true);
        passwordResetMapper.updateById(r);
        return Map.of("success", true);
    }

    /** 当前登录用户。 */
    public Map<String, Object> me(Long userId) {
        User u = userMapper.selectById(userId);
        if (u == null) throw new ApiException(ErrorCode.NOT_FOUND, "用户不存在");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId());
        m.put("email", u.getEmail());
        m.put("display_name", u.getDisplayName());
        m.put("role", u.getRole());
        m.put("status", u.getStatus());
        return m;
    }

    private Map<String, Object> tokenView(User u, boolean remember) {
        String token = jwtUtil.generate(u.getId(), u.getEmail(), u.getRole(), remember);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("access_token", token);
        m.put("token_type", "Bearer");
        m.put("expires_in", 168 * 3600);
        m.put("user", me(u.getId()));
        return m;
    }
}
