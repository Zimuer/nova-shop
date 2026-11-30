package com.nova.shop;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
@MapperScan("com.nova.shop.mapper")
public class NovaShopApplication {
    public static void main(String[] args) {
        SpringApplication.run(NovaShopApplication.class, args);
    }
}
