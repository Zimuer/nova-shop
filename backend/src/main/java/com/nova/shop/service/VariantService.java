package com.nova.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.entity.OfferVariant;
import com.nova.shop.mapper.OfferVariantMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** 商品规格：前台展示 + 后台管理。 */
@Service
@RequiredArgsConstructor
public class VariantService {

    private final OfferVariantMapper mapper;

    public List<Map<String, Object>> listForOffer(String offerId) {
        return mapper.selectList(new LambdaQueryWrapper<OfferVariant>()
                        .eq(OfferVariant::getOfferId, offerId)
                        .orderByAsc(OfferVariant::getSortOrder)
                        .orderByAsc(OfferVariant::getId))
                .stream().map(this::toMap).collect(Collectors.toList());
    }

    public OfferVariant require(String offerId, Long variantId) {
        if (variantId == null) throw new ApiException(ErrorCode.INVALID_PARAM, "请选择商品规格");
        OfferVariant v = mapper.selectById(variantId);
        if (v == null || !offerId.equals(v.getOfferId())) {
            throw new ApiException(ErrorCode.INVALID_PARAM, "商品规格不存在");
        }
        if (!Boolean.TRUE.equals(v.getOrderable()) || "out_of_stock".equals(v.getStockStatus())) {
            throw new ApiException(ErrorCode.NOT_ORDERABLE, "该规格暂时无货");
        }
        return v;
    }

    /** 原子扣减库存；库存为 0 的规格不参与扣减（演示数据可无库存池）。 */
    public void decreaseStock(Long variantId) {
        mapper.update(null, new com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper<OfferVariant>()
                .eq(OfferVariant::getId, variantId)
                .gt(OfferVariant::getStockQty, 0)
                .setSql("stock_qty = stock_qty - 1"));
    }

    public void delete(String offerId, Long id) {
        OfferVariant v = mapper.selectById(id);
        if (v == null || !offerId.equals(v.getOfferId())) {
            throw new ApiException(ErrorCode.NOT_FOUND, "规格不存在");
        }
        mapper.deleteById(id);
    }

    public Map<String, Object> save(String offerId, Map<String, Object> body) {
        OfferVariant v = new OfferVariant();
        Object id = body.get("id");
        if (id != null) v.setId(Long.valueOf(String.valueOf(id)));
        v.setOfferId(offerId);
        v.setName(str(body.get("name")));
        v.setSku(str(body.get("sku")));
        v.setPriceMinor(longVal(body.get("price_minor"), 0));
        v.setListPriceMinor(longVal(body.get("list_price_minor"), v.getPriceMinor()));
        v.setStockStatus(strOrDefault(body.get("stock_status"), "in_stock"));
        v.setStockQty(intVal(body.get("stock_qty"), 0));
        v.setOrderable(body.get("orderable") == null || Boolean.parseBoolean(String.valueOf(body.get("orderable"))));
        v.setAttributesJson(body.get("attributes_json") == null ? "{}" : String.valueOf(body.get("attributes_json")));
        v.setSortOrder(intVal(body.get("sort_order"), 0));
        // 编辑已有规格且价格变化时版本号 +1，符合报价版本校验契约；新增则从 1 开始
        if (v.getId() == null) {
            v.setVersion(1);
            v.setCreatedAt(OffsetDateTime.now());
        } else {
            OfferVariant old = mapper.selectById(v.getId());
            int oldVersion = old == null || old.getVersion() == null ? 1 : old.getVersion();
            boolean priceChanged = old != null && old.getPriceMinor() != null
                    && old.getPriceMinor().longValue() != v.getPriceMinor().longValue();
            v.setVersion(priceChanged ? oldVersion + 1 : oldVersion);
        }
        v.setUpdatedAt(OffsetDateTime.now());
        if (v.getId() == null) mapper.insert(v); else mapper.updateById(v);
        return toMap(mapper.selectById(v.getId()));
    }

    private Map<String, Object> toMap(OfferVariant v) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", v.getId());
        m.put("offer_id", v.getOfferId());
        m.put("name", v.getName());
        m.put("sku", v.getSku());
        m.put("price_minor", v.getPriceMinor());
        m.put("list_price_minor", v.getListPriceMinor());
        m.put("stock_status", v.getStockStatus());
        m.put("stock_qty", v.getStockQty());
        m.put("orderable", v.getOrderable());
        m.put("attributes_json", v.getAttributesJson());
        m.put("version", v.getVersion());
        m.put("sort_order", v.getSortOrder());
        return m;
    }

    private static String str(Object o) { return o == null ? null : String.valueOf(o); }
    private static String strOrDefault(Object o, String d) { return o == null || String.valueOf(o).isBlank() ? d : String.valueOf(o); }
    private static long longVal(Object o, long d) { return o == null ? d : Long.parseLong(String.valueOf(o)); }
    private static int intVal(Object o, int d) { return o == null ? d : Integer.parseInt(String.valueOf(o)); }
}
