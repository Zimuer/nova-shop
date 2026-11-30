package com.nova.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.nova.shop.entity.Product;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface ProductMapper extends BaseMapper<Product> {}
