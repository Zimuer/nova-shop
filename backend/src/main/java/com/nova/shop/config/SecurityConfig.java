package com.nova.shop.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nova.shop.common.R;
import com.nova.shop.security.JwtAuthFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * 安全配置：
 *  - 无状态 JWT（session STATELESS）
 *  - 公开接口放行；/api/v1/me、订单按用户列表需 USER；/admin/v1/** 需 ADMIN
 *  - 认证/授权失败返回统一信封 JSON（而非 Spring 默认 HTML）
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final ObjectMapper objectMapper;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> {})
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // 公开：商品、分类、帮助、认证、支付回调、模拟支付/交付
                .requestMatchers(
                        "/api/v1/offers/**", "/api/v1/categories", "/api/v1/articles/**",
                        "/api/v1/tutorials/**", "/api/v1/announcements", "/api/v1/coupons/**",
                        "/api/v1/tickets/**", "/uploads/**",
                        "/api/v1/auth/**", "/api/v1/payments/notify/**",
                        "/api/v1/payments/config", "/api/v1/orders",
                        "/api/v1/orders/**",
                        "/error"
                ).permitAll()
                // 管理后台：仅 ADMIN
                .requestMatchers("/admin/v1/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((req, resp, e) -> writeError(resp, HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "请先登录"))
                .accessDeniedHandler((req, resp, e) -> writeError(resp, HttpStatus.FORBIDDEN, "ADMIN_REQUIRED", "需要管理员权限"))
            )
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    private void writeError(jakarta.servlet.http.HttpServletResponse resp, HttpStatus status, String code, String msg)
            throws java.io.IOException {
        resp.setStatus(status.value());
        resp.setContentType("application/json;charset=UTF-8");
        R<Void> body = R.fail(code, msg);
        objectMapper.writeValue(resp.getWriter(), body);
    }
}
