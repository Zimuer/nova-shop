package com.nova.shop.config;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nova.shop.entity.User;
import com.nova.shop.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;

/** 启动时确保存在默认管理员（可用环境变量覆盖账号密码）。 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdminInitializer implements ApplicationRunner {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.email:admin@nova.shop}")
    private String adminEmail;
    @Value("${app.admin.password:Admin@123456}")
    private String adminPassword;

    @Override
    public void run(ApplicationArguments args) {
        String email = adminEmail.toLowerCase();
        if (userMapper.selectCount(new LambdaQueryWrapper<User>().eq(User::getEmail, email)) == 0) {
            User u = new User();
            u.setEmail(email);
            u.setPasswordHash(passwordEncoder.encode(adminPassword));
            u.setDisplayName("系统管理员");
            u.setRole("ADMIN");
            u.setStatus("active");
            u.setCreatedAt(OffsetDateTime.now());
            u.setUpdatedAt(OffsetDateTime.now());
            userMapper.insert(u);
            log.warn("已创建默认管理员: {}（请登录后尽快修改密码）", email);
        }
    }
}
