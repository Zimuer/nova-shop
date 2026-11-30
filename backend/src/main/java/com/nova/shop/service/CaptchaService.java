package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.entity.CaptchaCode;
import com.nova.shop.mapper.CaptchaCodeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

/** 图片验证码：生成 SVG，校验后即失效。 */
@Service
@RequiredArgsConstructor
public class CaptchaService {

    private static final char[] CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".toCharArray();
    private final CaptchaCodeMapper mapper;
    private final java.security.SecureRandom random = new java.security.SecureRandom();

    @Transactional
    public Map<String, Object> generate() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 4; i++) sb.append(CHARS[random.nextInt(CHARS.length)]);
        String code = sb.toString();
        String id = UUID.randomUUID().toString().replace("-", "");

        CaptchaCode c = new CaptchaCode();
        c.setId(id);
        c.setCode(code);
        c.setExpiresAt(OffsetDateTime.now().plusMinutes(5));
        c.setUsed(false);
        c.setCreatedAt(OffsetDateTime.now());
        mapper.insert(c);

        StringBuilder svg = new StringBuilder();
        svg.append("<svg xmlns='http://www.w3.org/2000/svg' width='120' height='40' viewBox='0 0 120 40'>");
        svg.append("<rect width='120' height='40' rx='6' fill='#eef2ff'/>");
        for (int i = 0; i < 6; i++) {
            svg.append("<line x1='").append(random.nextInt(120)).append("' y1='")
                    .append(random.nextInt(40)).append("' x2='")
                    .append(random.nextInt(120)).append("' y2='")
                    .append(random.nextInt(40)).append("' stroke='#c7d2fe' stroke-width='1'/>");
        }
        for (int i = 0; i < code.length(); i++) {
            int x = 14 + i * 26;
            int y = 28 + random.nextInt(6) - 3;
            String color = switch (i % 3) { case 0 -> "#4338ca"; case 1 -> "#0f766e"; default -> "#b91c1c"; };
            svg.append("<text x='").append(x).append("' y='").append(y)
                    .append("' font-family='Arial' font-size='22' font-weight='bold' fill='")
                    .append(color).append("' transform='rotate(")
                    .append(random.nextInt(20) - 10).append(' ').append(x).append(' ')
                    .append(y).append(")'>").append(code.charAt(i)).append("</text>");
        }
        svg.append("</svg>");
        return Map.of("captcha_id", id, "svg", svg.toString());
    }

    @Transactional
    public void verify(String id, String code) {
        if (id == null || code == null || id.isBlank() || code.isBlank()) {
            throw new ApiException(ErrorCode.CAPTCHA_INVALID);
        }
        CaptchaCode c = mapper.selectOne(new LambdaQueryWrapper<CaptchaCode>()
                .eq(CaptchaCode::getId, id).last("LIMIT 1"));
        if (c == null || Boolean.TRUE.equals(c.getUsed()) || c.getExpiresAt().isBefore(OffsetDateTime.now())
                || !c.getCode().equalsIgnoreCase(code.trim())) {
            throw new ApiException(ErrorCode.CAPTCHA_INVALID);
        }
        c.setUsed(true);
        mapper.updateById(c);
    }
}
