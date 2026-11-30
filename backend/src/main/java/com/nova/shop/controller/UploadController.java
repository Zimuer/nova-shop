package com.nova.shop.controller;

import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.common.R;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** 管理端通用图片上传：公告 Markdown 贴图、教程步骤图、封面图共用。 */
@RestController
@RequestMapping("/admin/v1/uploads")
@RequiredArgsConstructor
public class UploadController {

    private static final long MAX_SIZE = 8L * 1024 * 1024;
    private static final Set<String> ALLOWED = Set.of(
            "image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml");

    @Value("${app.upload.image-dir:./uploads/images}")
    private String imageDir;

    /** 上传单张图片，返回可直接写入 Markdown / image_url 的相对 URL。 */
    @PostMapping("/image")
    public R<Map<String, Object>> uploadImage(@RequestParam("file") MultipartFile file) {
        if (file == null || file.isEmpty()) throw new ApiException(ErrorCode.INVALID_PARAM, "请选择图片");
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (!ALLOWED.contains(type)) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "仅支持 JPG / PNG / GIF / WEBP / SVG 图片");
        }
        if (file.getSize() > MAX_SIZE) throw new ApiException(ErrorCode.INVALID_PARAM, "图片不能超过 8MB");

        String ext = switch (type) {
            case "image/jpeg" -> ".jpg";
            case "image/png" -> ".png";
            case "image/gif" -> ".gif";
            case "image/svg+xml" -> ".svg";
            default -> ".webp";
        };
        String sub = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyy/MM"));
        String name = UUID.randomUUID().toString().replace("-", "") + ext;
        Path dir = Paths.get(imageDir).toAbsolutePath().normalize().resolve(sub);
        try {
            Files.createDirectories(dir);
            Files.copy(file.getInputStream(), dir.resolve(name), StandardCopyOption.REPLACE_EXISTING);
        } catch (Exception e) {
            throw new ApiException(ErrorCode.INTERNAL, "图片上传失败：" + e.getMessage());
        }

        String url = "/uploads/images/" + sub + "/" + name;
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("url", url);
        data.put("file_name", file.getOriginalFilename());
        data.put("file_size", file.getSize());
        return R.ok(data);
    }
}
