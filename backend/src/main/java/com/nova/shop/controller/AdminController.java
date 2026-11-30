package com.nova.shop.controller;

import com.nova.shop.common.R;
import com.nova.shop.entity.Article;
import com.nova.shop.entity.Category;
import com.nova.shop.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 管理后台 API。所有接口需 ADMIN 角色（由 SecurityConfig 的 /admin/v1/** 规则保护）。
 * 统一信封 {data, request_id} 与前台一致。
 */
@RestController
@RequestMapping("/admin/v1")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final com.nova.shop.service.VariantService variantService;
    private final com.nova.shop.service.CouponService couponService;
    private final com.nova.shop.service.ContentService contentService;

    // ---------- 仪表盘 ----------
    @GetMapping("/dashboard")
    public R<Map<String, Object>> dashboard() { return R.ok(adminService.dashboard()); }

    // ---------- 分类 ----------
    @GetMapping("/categories")
    public R<List<Category>> listCategories() { return R.ok(adminService.listCategories()); }

    @PostMapping("/categories")
    public R<Category> saveCategory(@RequestBody Category c) { return R.ok(adminService.saveCategory(c)); }

    @DeleteMapping("/categories/{id}")
    public R<Void> deleteCategory(@PathVariable String id) { adminService.deleteCategory(id); return R.ok(null); }

    // ---------- 商品 ----------
    @GetMapping("/products")
    public R<Map<String, Object>> listProducts(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword) {
        return R.ok(adminService.listProducts(page, size, keyword));
    }

    @PostMapping("/products")
    public R<Map<String, Object>> saveProduct(@RequestBody Map<String, Object> body) {
        return R.ok(adminService.saveProduct(body));
    }

    @DeleteMapping("/products/{id}")
    public R<Void> deleteProduct(@PathVariable String id) { adminService.deleteProduct(id); return R.ok(null); }

    @PostMapping("/offers/{offerId}/toggle")
    public R<Void> toggleOffer(@PathVariable String offerId, @RequestParam boolean orderable) {
        adminService.toggleOffer(offerId, orderable);
        return R.ok(null);
    }

    // ---------- 帮助中心 ----------
    @GetMapping("/articles")
    public R<Map<String, Object>> listArticles(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String category) {
        return R.ok(adminService.listArticles(page, size, category));
    }

    @PostMapping("/articles")
    public R<Article> saveArticle(@RequestBody Article a) { return R.ok(adminService.saveArticle(a)); }

    @DeleteMapping("/articles/{id}")
    public R<Void> deleteArticle(@PathVariable Long id) { adminService.deleteArticle(id); return R.ok(null); }

    // ---------- 用户 ----------
    @GetMapping("/users")
    public R<Map<String, Object>> listUsers(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword) {
        return R.ok(adminService.listUsers(page, size, keyword));
    }

    @PostMapping("/users")
    public R<Map<String, Object>> saveUser(@RequestBody Map<String, Object> body) {
        return R.ok(adminService.saveUser(body));
    }

    @PostMapping("/users/{id}/toggle")
    public R<Void> toggleUser(@PathVariable Long id, @RequestParam boolean active) {
        adminService.toggleUser(id, active);
        return R.ok(null);
    }

    // ---------- 订单 ----------
    @GetMapping("/orders")
    public R<Map<String, Object>> listOrders(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String keyword) {
        return R.ok(adminService.listOrders(page, size, status, keyword));
    }

    @GetMapping("/orders/{id}")
    public R<Map<String, Object>> orderDetail(@PathVariable Long id) { return R.ok(adminService.orderDetail(id)); }

    @PostMapping("/orders/{id}/refund")
    public R<Void> refund(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        String note = body == null ? null : body.get("note");
        adminService.refundOrder(id, note);
        return R.ok(null);
    }

    // ---------- 卡密 ----------
    @GetMapping("/codes")
    public R<Map<String, Object>> listCodes(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String offer_id) {
        return R.ok(adminService.listCodes(page, size, offer_id));
    }

    @PostMapping("/codes/import")
    public R<Map<String, Object>> importCodes(@RequestBody Map<String, Object> body) {
        String offerId = String.valueOf(body.get("offer_id"));
        @SuppressWarnings("unchecked")
        List<String> codes = (List<String>) body.get("codes");
        return R.ok(adminService.importCodes(offerId, codes));
    }

    // ---------- 工单 ----------
    @GetMapping("/tickets")
    public R<List<?>> listTickets(@RequestParam(required = false) String status) {
        return R.ok(adminService.listTickets(status));
    }

    @GetMapping("/tickets/{id}")
    public R<Map<String, Object>> ticketDetail(@PathVariable Long id) {
        return R.ok(adminService.ticketDetail(id));
    }

    @PostMapping("/tickets/{id}/reply")
    public R<Void> replyTicket(@PathVariable Long id, @RequestBody Map<String, String> body) {
        adminService.replyTicket(id, body.get("content"), body.get("author"));
        return R.ok(null);
    }

    @PostMapping("/tickets/{id}")
    public R<Void> updateTicket(@PathVariable Long id, @RequestBody Map<String, String> body) {
        adminService.updateTicket(id, body.get("status"), body.get("assignee"));
        return R.ok(null);
    }

    // ---------- 商品规格 ----------
    @GetMapping("/offers/{offerId}/variants")
    public R<List<Map<String, Object>>> listVariants(@PathVariable String offerId) {
        return R.ok(variantService.listForOffer(offerId));
    }

    @PostMapping("/offers/{offerId}/variants")
    public R<Map<String, Object>> saveVariant(@PathVariable String offerId, @RequestBody Map<String, Object> body) {
        return R.ok(variantService.save(offerId, body));
    }

    @DeleteMapping("/offers/{offerId}/variants/{id}")
    public R<Void> deleteVariant(@PathVariable String offerId, @PathVariable Long id) {
        variantService.delete(offerId, id);
        return R.ok(null);
    }

    // ---------- 优惠券 ----------
    @GetMapping("/coupons")
    public R<List<Map<String, Object>>> listCoupons() { return R.ok(couponService.adminList()); }

    @PostMapping("/coupons")
    public R<Map<String, Object>> saveCoupon(@RequestBody Map<String, Object> body) {
        return R.ok(couponService.adminSave(body));
    }

    @DeleteMapping("/coupons/{id}")
    public R<Void> deleteCoupon(@PathVariable Long id) { couponService.delete(id); return R.ok(null); }

    // ---------- 图文教程 ----------
    @GetMapping("/tutorials")
    public R<List<Map<String, Object>>> listTutorials() { return R.ok(contentService.adminTutorials()); }

    @PostMapping("/tutorials")
    public R<Map<String, Object>> saveTutorial(@RequestBody Map<String, Object> body) {
        return R.ok(contentService.adminSaveTutorial(body));
    }

    @DeleteMapping("/tutorials/{id}")
    public R<Void> deleteTutorial(@PathVariable Long id) { contentService.deleteTutorial(id); return R.ok(null); }

    // ---------- 平台公告 ----------
    @GetMapping("/announcements")
    public R<List<Map<String, Object>>> listAnnouncements() { return R.ok(contentService.adminAnnouncements()); }

    @PostMapping("/announcements")
    public R<Map<String, Object>> saveAnnouncement(@RequestBody Map<String, Object> body) {
        return R.ok(contentService.adminSaveAnnouncement(body));
    }

    @DeleteMapping("/announcements/{id}")
    public R<Void> deleteAnnouncement(@PathVariable Long id) { contentService.deleteAnnouncement(id); return R.ok(null); }
}
