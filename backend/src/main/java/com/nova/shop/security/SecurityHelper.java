package com.nova.shop.security;

import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/** 从 SecurityContext 读取当前登录用户。 */
public final class SecurityHelper {

    private SecurityHelper() {}

    public static JwtAuthFilter.LoginUser current() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !(a.getPrincipal() instanceof JwtAuthFilter.LoginUser u)) return null;
        return u;
    }

    /** 要求已登录，否则抛 UNAUTHORIZED。 */
    public static JwtAuthFilter.LoginUser require() {
        JwtAuthFilter.LoginUser u = current();
        if (u == null) throw new ApiException(ErrorCode.UNAUTHORIZED);
        return u;
    }

    public static Long requireUserId() {
        return Long.valueOf(require().uid());
    }
}
