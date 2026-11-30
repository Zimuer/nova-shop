package com.nova.shop.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** 允许前端开发服务器与部署地址跨域访问。可用 app.cors.allowed-origins 覆盖。 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${app.upload.dir:./uploads/tickets}")
    private String uploadDir;

    @Value("${app.upload.image-dir:./uploads/images}")
    private String imageDir;

    @Value("${app.cors.allowed-origins:http://localhost:*,http://127.0.0.1:*,http://192.168.150.101:*}")
    private String[] allowedOrigins;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String dir = java.nio.file.Paths.get(uploadDir).toAbsolutePath().normalize().toString();
        registry.addResourceHandler("/uploads/tickets/**").addResourceLocations("file:" + dir + "/");
        String images = java.nio.file.Paths.get(imageDir).toAbsolutePath().normalize().toString();
        registry.addResourceHandler("/uploads/images/**").addResourceLocations("file:" + images + "/");
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
                .allowedOriginPatterns(allowedOrigins)
                .allowedMethods("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS")
                .allowedHeaders("*")
                .exposedHeaders("X-Request-Id", "Authorization")
                .allowCredentials(true)
                .maxAge(3600);
    }
}
