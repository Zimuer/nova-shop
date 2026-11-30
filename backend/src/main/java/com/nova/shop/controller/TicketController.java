package com.nova.shop.controller;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.common.R;
import com.nova.shop.entity.Order;
import com.nova.shop.entity.Ticket;
import com.nova.shop.entity.TicketAttachment;
import com.nova.shop.entity.TicketReply;
import com.nova.shop.mapper.OrderMapper;
import com.nova.shop.mapper.TicketAttachmentMapper;
import com.nova.shop.mapper.TicketMapper;
import com.nova.shop.mapper.TicketReplyMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/** 前台工单：游客按邮箱关联订单后提交、查询，并支持图片/视频附件。 */
@RestController
@RequestMapping("/api/v1/tickets")
@RequiredArgsConstructor
public class TicketController {

    private final TicketMapper ticketMapper;
    private final OrderMapper orderMapper;
    private final TicketAttachmentMapper attachmentMapper;
    private final TicketReplyMapper replyMapper;

    @Value("${app.upload.dir:./uploads/tickets}")
    private String uploadDir;

    @PostMapping
    public R<Map<String, Object>> create(@RequestBody Map<String, Object> body) {
        String email = String.valueOf(body.getOrDefault("email", "")).trim();
        String orderNo = body.get("order_no") == null ? null : String.valueOf(body.get("order_no"));
        String title = String.valueOf(body.getOrDefault("title", "")).trim();
        String content = String.valueOf(body.getOrDefault("content", "")).trim();
        String priority = body.get("priority") == null ? "中" : String.valueOf(body.get("priority"));
        if (!email.contains("@") || title.isBlank() || content.isBlank()) {
            throw new ApiException(ErrorCode.INVALID_TICKET);
        }
        Ticket t = new Ticket();
        t.setContact(email);
        if (orderNo != null && !orderNo.isBlank()) {
            Order order = orderMapper.selectOne(new LambdaQueryWrapper<Order>()
                    .eq(Order::getOrderNo, orderNo).last("LIMIT 1"));
            t.setOrderId(order == null ? null : order.getId());
        }
        t.setRequirement("[" + priority + "] " + title + "\n" + content);
        t.setStatus("pending");
        t.setCreatedAt(OffsetDateTime.now());
        t.setUpdatedAt(OffsetDateTime.now());
        t.setUserLastViewedAt(OffsetDateTime.now());
        ticketMapper.insert(t);
        return R.ok(Map.of("id", t.getId(), "status", "pending"));
    }

    /** 校验邮箱是否为工单提交人，防止他人查看/回复/关闭。 */
    private Ticket ownedTicket(Long id, String email) {
        Ticket t = ticketMapper.selectById(id);
        if (t == null) throw new ApiException(ErrorCode.NOT_FOUND, "工单不存在");
        if (email == null || email.isBlank() || !email.contains("@")
                || t.getContact() == null || !t.getContact().equalsIgnoreCase(email.trim())) {
            throw new ApiException(ErrorCode.FORBIDDEN, "邮箱与工单不匹配");
        }
        return t;
    }

    /** 用户追加回复；关闭后的工单不可再回复。 */
    @PostMapping("/{id}/replies")
    public R<Map<String, Object>> reply(@PathVariable Long id, @RequestBody Map<String, String> body) {
        Ticket t = ownedTicket(id, body.get("email"));
        String content = body.get("content") == null ? "" : body.get("content").trim();
        if (content.isBlank()) throw new ApiException(ErrorCode.INVALID_PARAM, "回复内容不能为空");
        if ("done".equals(t.getStatus())) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "工单已完成，无法继续回复");
        }
        TicketReply r = new TicketReply();
        r.setTicketId(id);
        r.setAuthor(t.getContact());
        r.setRole("user");
        r.setContent(content);
        r.setCreatedAt(OffsetDateTime.now());
        replyMapper.insert(r);
        t.setUserLastViewedAt(OffsetDateTime.now());
        t.setUpdatedAt(OffsetDateTime.now());
        ticketMapper.updateById(t);
        return R.ok(Map.of("id", r.getId()));
    }

    /** 用户关闭工单：关闭即表示用户确认已完成，管理端无权限关闭。 */
    @PostMapping("/{id}/close")
    public R<Void> close(@PathVariable Long id, @RequestBody Map<String, String> body) {
        Ticket t = ownedTicket(id, body.get("email"));
        if (!"done".equals(t.getStatus())) {
            t.setStatus("done");
            t.setUserLastViewedAt(OffsetDateTime.now());
            t.setUpdatedAt(OffsetDateTime.now());
            ticketMapper.updateById(t);
        }
        return R.ok(null);
    }

    /** 用户打开工单时标记已查看，清零未读角标。 */
    @PostMapping("/{id}/view")
    public R<Void> markViewed(@PathVariable Long id, @RequestBody Map<String, String> body) {
        Ticket t = ownedTicket(id, body.get("email"));
        t.setUserLastViewedAt(OffsetDateTime.now());
        ticketMapper.updateById(t);
        return R.ok(null);
    }

    /** 上传附件：最多 5 个，图片 8MB，视频 48MB。 */
    @PostMapping("/{id}/attachments")
    public R<Map<String, Object>> upload(@PathVariable Long id,
                                         @RequestParam("email") String email,
                                         @RequestParam("files") MultipartFile[] files) {
        ownedTicket(id, email);
        long existing = attachmentMapper.selectCount(new LambdaQueryWrapper<TicketAttachment>()
                .eq(TicketAttachment::getTicketId, id));
        if (existing + files.length > 5) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "每个工单最多上传 5 个附件");
        }
        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize().resolve(String.valueOf(id));
        List<Map<String, Object>> saved = new ArrayList<>();
        try {
            Files.createDirectories(dir);
            for (MultipartFile f : files) {
                if (f.isEmpty()) continue;
                String type = f.getContentType() == null ? "" : f.getContentType().toLowerCase(Locale.ROOT);
                long limit = type.startsWith("image/") ? 8L * 1024 * 1024 : 48L * 1024 * 1024;
                if (!type.equals("image/jpeg") && !type.equals("image/png")
                        && !type.equals("video/mp4") && !type.equals("video/webm")) {
                    throw new ApiException(ErrorCode.INVALID_PARAM, "仅支持 JPG/PNG/MP4/WEBM 文件");
                }
                if (f.getSize() > limit) {
                    throw new ApiException(ErrorCode.INVALID_PARAM, "单个附件超过大小限制");
                }
                String ext = switch (type) {
                    case "image/jpeg" -> ".jpg";
                    case "image/png" -> ".png";
                    case "video/mp4" -> ".mp4";
                    default -> ".webm";
                };
                String name = UUID.randomUUID().toString().replace("-", "") + ext;
                Files.copy(f.getInputStream(), dir.resolve(name), StandardCopyOption.REPLACE_EXISTING);

                TicketAttachment a = new TicketAttachment();
                a.setTicketId(id);
                a.setFileName(f.getOriginalFilename());
                a.setFileUrl("/uploads/tickets/" + id + "/" + name);
                a.setFileSize(f.getSize());
                a.setCreatedAt(OffsetDateTime.now());
                attachmentMapper.insert(a);

                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", a.getId());
                m.put("file_name", a.getFileName());
                m.put("file_url", a.getFileUrl());
                m.put("file_size", a.getFileSize());
                saved.add(m);
            }
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw new ApiException(ErrorCode.INTERNAL, "附件上传失败");
        }
        return R.ok(Map.of("items", saved));
    }

    @GetMapping
    public R<Map<String, Object>> list(@RequestParam String email) {
        List<Map<String, Object>> items = ticketMapper.selectList(new LambdaQueryWrapper<Ticket>()
                        .apply("lower(contact) = {0}", email.trim().toLowerCase())
                        .orderByDesc(Ticket::getId))
                .stream().map(t -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", t.getId());
                    m.put("order_id", t.getOrderId());
                    m.put("contact", t.getContact());
                    m.put("requirement", t.getRequirement());
                    m.put("status", t.getStatus());
                    m.put("assignee", t.getAssignee());
                    m.put("created_at", t.getCreatedAt());
                    m.put("attachments", attachmentMapper.selectList(new LambdaQueryWrapper<TicketAttachment>()
                            .eq(TicketAttachment::getTicketId, t.getId()).orderByAsc(TicketAttachment::getId))
                            .stream().map(a -> {
                                Map<String, Object> am = new LinkedHashMap<>();
                                am.put("file_name", a.getFileName());
                                am.put("file_url", a.getFileUrl());
                                am.put("file_size", a.getFileSize());
                                return am;
                            }).toList());
                    List<TicketReply> replies = replyMapper.selectList(new LambdaQueryWrapper<TicketReply>()
                            .eq(TicketReply::getTicketId, t.getId()).orderByAsc(TicketReply::getId));
                    m.put("replies", replies.stream().map(r -> {
                        Map<String, Object> rm = new LinkedHashMap<>();
                        rm.put("author", r.getAuthor());
                        rm.put("role", r.getRole() == null ? "admin" : r.getRole());
                        rm.put("content", r.getContent());
                        rm.put("created_at", r.getCreatedAt());
                        return rm;
                    }).toList());
                    long unread = replies.stream()
                            .filter(r -> !"user".equals(r.getRole()))
                            .filter(r -> t.getUserLastViewedAt() == null || r.getCreatedAt() == null
                                    || r.getCreatedAt().isAfter(t.getUserLastViewedAt()))
                            .count();
                    m.put("unread_count", (int) unread);
                    m.put("user_last_viewed_at", t.getUserLastViewedAt());
                    return m;
                }).toList();
        return R.ok(Map.of("items", items));
    }
}
