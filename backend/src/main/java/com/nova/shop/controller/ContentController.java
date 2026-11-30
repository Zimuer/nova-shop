package com.nova.shop.controller;

import com.nova.shop.common.R;
import com.nova.shop.service.ContentService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** 前台图文教程与平台公告。 */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ContentController {

    private final ContentService contentService;

    @GetMapping("/tutorials")
    public R<Map<String, Object>> tutorials() { return R.ok(contentService.tutorials()); }

    @GetMapping("/tutorials/{slug}")
    public R<Map<String, Object>> tutorial(@PathVariable String slug) { return R.ok(contentService.tutorial(slug)); }

    @GetMapping("/announcements")
    public R<Map<String, Object>> announcements() { return R.ok(contentService.announcements()); }
}
