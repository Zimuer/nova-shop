package com.nova.shop.controller;

import com.nova.shop.common.R;
import com.nova.shop.service.ArticleService;
import com.nova.shop.service.OfferService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class OfferController {

    private final OfferService offerService;
    private final ArticleService articleService;

    /** GET /api/v1/offers —— 商品列表 + 分类 + 各渠道报价 */
    @GetMapping("/offers")
    public R<Map<String, Object>> list(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String cursor,
            @RequestParam(defaultValue = "20") int limit) {
        return R.ok(offerService.list(category, cursor, limit));
    }

    /** GET /api/v1/offers/:slug —— 商品详情 */
    @GetMapping("/offers/{slug}")
    public R<Map<String, Object>> detail(@PathVariable String slug) {
        return R.ok(Map.of("item", offerService.get(slug)));
    }

    /** GET /api/v1/categories —— 分类列表（含商品数） */
    @GetMapping("/categories")
    public R<Map<String, Object>> categories() {
        return R.ok(offerService.categories());
    }

    /** GET /api/v1/articles —— 帮助中心列表 */
    @GetMapping("/articles")
    public R<Map<String, Object>> articles(@RequestParam(required = false) String category) {
        return R.ok(articleService.list(category));
    }

    /** GET /api/v1/articles/:slug —— 文章详情 */
    @GetMapping("/articles/{slug}")
    public R<Map<String, Object>> article(@PathVariable String slug) {
        return R.ok(Map.of("article", articleService.get(slug)));
    }
}
