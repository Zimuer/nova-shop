package com.nova.shop.security;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nova.shop.entity.User;
import com.nova.shop.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;

/** Spring Security 用户来源：数据库 users 表。 */
@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UserMapper userMapper;

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        User u = userMapper.selectOne(new LambdaQueryWrapper<User>()
                .eq(User::getEmail, email.toLowerCase()).last("LIMIT 1"));
        if (u == null) throw new UsernameNotFoundException("用户不存在");
        String authority = u.isAdmin() ? "ROLE_ADMIN" : "ROLE_USER";
        return org.springframework.security.core.userdetails.User
                .withUsername(u.getEmail())
                .password(u.getPasswordHash())
                .disabled(!u.isActive())
                .authorities(List.of(new SimpleGrantedAuthority(authority)))
                .build();
    }
}
