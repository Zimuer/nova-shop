package com.nova.shop.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.time.Instant;
import java.util.Date;
import java.util.Map;

/** JWT 签发与解析。密钥通过环境变量 JWT_SECRET 注入，默认仅用于开发。 */
@Component
public class JwtUtil {

    @Value("${app.jwt.secret:nova-shop-dev-secret-key-change-me-please-32bytes}")
    private String secret;

    @Value("${app.jwt.expire-hours:168}")
    private long expireHours;

    private SecretKey key() {
        return Keys.hmacShaKeyFor(secret.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    /** 生成 token，claims 含 uid / email / role。 */
    public String generate(Long userId, String email, String role) {
        return generate(userId, email, role, false);
    }

    /** 记住我：延长到 30 天。 */
    public String generate(Long userId, String email, String role, boolean remember) {
        Instant now = Instant.now();
        long hours = remember ? 24 * 30 : expireHours;
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .claims(Map.of("email", email, "role", role))
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(hours * 3600)))
                .signWith(key())
                .compact();
    }

    /** 游客查单用的短期令牌（30 分钟）。 */
    public String generateLookup(Long orderId, String orderNo) {
        Instant now = Instant.now();
        Map<String, Object> claims = new java.util.HashMap<>();
        claims.put("kind", "lookup");
        claims.put("order_id", orderId);
        claims.put("order_no", orderNo);
        return Jwts.builder()
                .subject(String.valueOf(orderId))
                .claims(claims)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(30 * 60)))
                .signWith(key())
                .compact();
    }

    /** 解析并校验签名/过期；失败抛异常。 */
    public Claims parse(String token) {
        return Jwts.parser()
                .verifyWith(key())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    /** 安全的读取：无效返回 null。 */
    public Claims tryParse(String token) {
        try { return parse(token); } catch (Exception e) { return null; }
    }
}
