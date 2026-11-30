package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.entity.Article;
import com.nova.shop.mapper.ArticleMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ArticleService {

    private final ArticleMapper articleMapper;

    private static final List<Map<String, String>> CATEGORIES = List.of(
            Map.of("id", "all", "name", "全部文档"),
            Map.of("id", "start", "name", "入门指南"),
            Map.of("id", "pay", "name", "支付与退款"),
            Map.of("id", "delivery", "name", "交付与开通"),
            Map.of("id", "account", "name", "账号与安全"),
            Map.of("id", "terms", "name", "条款与隐私")
    );

    /** 文章列表：结构化 block + updated_at（对齐前端 articles 结构）。 */
    public Map<String, Object> list(String category) {
        LambdaQueryWrapper<Article> q = new LambdaQueryWrapper<Article>()
                .eq(Article::getPublished, true)
                .orderByAsc(Article::getSortOrder);
        if (category != null && !category.isEmpty() && !"all".equals(category)) {
            q.eq(Article::getCategory, category);
        }
        List<Map<String, Object>> items = articleMapper.selectList(q).stream()
                .map(this::toMap)
                .collect(Collectors.toList());
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("categories", CATEGORIES);
        data.put("items", items);
        return data;
    }

    /** 单篇文章详情。 */
    public Map<String, Object> get(String slug) {
        LambdaQueryWrapper<Article> q = new LambdaQueryWrapper<Article>()
                .eq(Article::getSlug, slug)
                .eq(Article::getPublished, true)
                .last("LIMIT 1");
        Article a = articleMapper.selectOne(q);
        if (a == null) throw new ApiException(ErrorCode.NOT_FOUND, "文档不存在：" + slug);
        return toMap(a);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> toMap(Article a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("slug", a.getSlug());
        m.put("category", a.getCategory());
        m.put("title", a.getTitle());
        m.put("summary", a.getSummary());
        // 管理端 Markdown 正文：前台优先渲染此字段
        m.put("content_md", a.getContentMd());
        if (a.getUpdatedAt() != null) {
            m.put("updated_at", a.getUpdatedAt().format(DateTimeFormatter.ofPattern("yyyy-MM-dd")));
        }
        // blocks 用原生 List（content_json 已是 JSON 字符串），反序列化成 List<Map>
        if (a.getContentJson() != null && !a.getContentJson().isBlank()) {
            try {
                m.put("blocks", new com.fasterxml.jackson.databind.ObjectMapper()
                        .readValue(a.getContentJson(), List.class));
            } catch (Exception ignored) {
                m.put("blocks", List.of());
            }
        } else {
            m.put("blocks", List.of());
        }
        return m;
    }
}
