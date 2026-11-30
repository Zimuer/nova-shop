package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.entity.Announcement;
import com.nova.shop.entity.Tutorial;
import com.nova.shop.mapper.AnnouncementMapper;
import com.nova.shop.mapper.TutorialMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** 图文教程与平台公告。 */
@Service
@RequiredArgsConstructor
public class ContentService {

    private final TutorialMapper tutorialMapper;
    private final AnnouncementMapper announcementMapper;
    private final ObjectMapper objectMapper;

    public Map<String, Object> tutorials() {
        List<Tutorial> list = tutorialMapper.selectList(new LambdaQueryWrapper<Tutorial>()
                .eq(Tutorial::getPublished, true)
                .orderByAsc(Tutorial::getSortOrder).orderByAsc(Tutorial::getId));
        List<Map<String, Object>> items = list.stream().map(this::tutorialView).toList();
        Map<String, String> labels = Map.of(
                "client", "客户端登录", "account", "账号安全",
                "activation", "自助交付", "aftersales", "售后退款");
        List<Map<String, Object>> categories = list.stream()
                .map(Tutorial::getCategory).filter(java.util.Objects::nonNull).distinct()
                .map(id -> Map.<String, Object>of("id", id, "name", labels.getOrDefault(id, id)))
                .toList();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("categories", categories);
        data.put("items", items);
        return data;
    }

    public Map<String, Object> tutorial(String slug) {
        Tutorial t = tutorialMapper.selectOne(new LambdaQueryWrapper<Tutorial>()
                .eq(Tutorial::getSlug, slug).eq(Tutorial::getPublished, true).last("LIMIT 1"));
        if (t == null) throw new ApiException(ErrorCode.NOT_FOUND, "教程不存在");
        return Map.of("tutorial", tutorialView(t));
    }

    public Map<String, Object> announcements() {
        List<Map<String, Object>> items = announcementMapper.selectList(new LambdaQueryWrapper<Announcement>()
                        .eq(Announcement::getPublished, true)
                        .orderByDesc(Announcement::getPinned)
                        .orderByDesc(Announcement::getPublishedAt))
                .stream().map(a -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", a.getId());
                    m.put("title", a.getTitle());
                    m.put("content", a.getContent());
                    m.put("pinned", a.getPinned());
                    m.put("published_at", a.getPublishedAt());
                    return m;
                }).toList();
        return Map.of("items", items);
    }

    public List<Map<String, Object>> adminTutorials() {
        return tutorialMapper.selectList(new LambdaQueryWrapper<Tutorial>().orderByDesc(Tutorial::getId))
                .stream().map(this::tutorialView).toList();
    }

    public Map<String, Object> adminSaveTutorial(Map<String, Object> body) {
        Tutorial t = new Tutorial();
        Object id = body.get("id");
        if (id != null) t.setId(Long.valueOf(String.valueOf(id)));
        t.setSlug(String.valueOf(body.get("slug")));
        t.setCategory(String.valueOf(body.getOrDefault("category", "delivery")));
        t.setTitle(String.valueOf(body.getOrDefault("title", t.getSlug())));
        t.setSummary(body.get("summary") == null ? null : String.valueOf(body.get("summary")));
        t.setCoverUrl(body.get("cover_url") == null ? null : String.valueOf(body.get("cover_url")));
        Object steps = body.get("steps_json");
        t.setStepsJson(steps == null ? "[]" : toJson(steps));
        t.setPublished(body.get("published") == null || Boolean.parseBoolean(String.valueOf(body.get("published"))));
        t.setSortOrder(body.get("sort_order") == null ? 0 : Integer.parseInt(String.valueOf(body.get("sort_order"))));
        t.setUpdatedAt(OffsetDateTime.now());
        if (t.getId() == null) { t.setCreatedAt(OffsetDateTime.now()); tutorialMapper.insert(t); }
        else tutorialMapper.updateById(t);
        return Map.of("id", t.getId());
    }

    public List<Map<String, Object>> adminAnnouncements() {
        return announcementMapper.selectList(new LambdaQueryWrapper<Announcement>().orderByDesc(Announcement::getId))
                .stream().map(a -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", a.getId());
                    m.put("title", a.getTitle());
                    m.put("content", a.getContent());
                    m.put("pinned", a.getPinned());
                    m.put("published", a.getPublished());
                    m.put("published_at", a.getPublishedAt());
                    return m;
                }).toList();
    }

    public Map<String, Object> adminSaveAnnouncement(Map<String, Object> body) {
        Announcement a = new Announcement();
        Object id = body.get("id");
        if (id != null) a.setId(Long.valueOf(String.valueOf(id)));
        a.setTitle(String.valueOf(body.get("title")));
        a.setContent(String.valueOf(body.getOrDefault("content", "")));
        a.setPinned(body.get("pinned") != null && Boolean.parseBoolean(String.valueOf(body.get("pinned"))));
        a.setPublished(body.get("published") == null || Boolean.parseBoolean(String.valueOf(body.get("published"))));
        a.setPublishedAt(OffsetDateTime.now());
        a.setUpdatedAt(OffsetDateTime.now());
        if (a.getId() == null) { a.setCreatedAt(OffsetDateTime.now()); announcementMapper.insert(a); }
        else announcementMapper.updateById(a);
        return Map.of("id", a.getId());
    }

    public void deleteTutorial(Long id) { tutorialMapper.deleteById(id); }

    public void deleteAnnouncement(Long id) { announcementMapper.deleteById(id); }

    private Map<String, Object> tutorialView(Tutorial t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("slug", t.getSlug());
        m.put("category", t.getCategory());
        m.put("title", t.getTitle());
        m.put("summary", t.getSummary());
        m.put("cover_url", t.getCoverUrl());
        m.put("steps", parseList(t.getStepsJson()));
        m.put("steps_json", t.getStepsJson());
        m.put("published", t.getPublished());
        m.put("sort_order", t.getSortOrder());
        return m;
    }

    private List<Map<String, Object>> parseList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() {}); }
        catch (Exception e) { return List.of(); }
    }

    private String toJson(Object o) {
        try { return objectMapper.writeValueAsString(o); }
        catch (Exception e) { return "[]"; }
    }
}
