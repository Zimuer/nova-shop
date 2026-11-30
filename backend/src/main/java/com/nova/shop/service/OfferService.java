package com.nova.shop.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nova.shop.common.ApiException;
import com.nova.shop.common.ErrorCode;
import com.nova.shop.dto.OfferItemDTO;
import com.nova.shop.entity.Category;
import com.nova.shop.entity.VOffer;
import com.nova.shop.mapper.CategoryMapper;
import com.nova.shop.mapper.VOfferMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OfferService {

    private final VOfferMapper vOfferMapper;
    private final CategoryMapper categoryMapper;
    private final ObjectMapper objectMapper;
    private final com.nova.shop.mapper.OfferVariantMapper offerVariantMapper;

    /** 商品列表：返回 categories（含 count）+ items + next_cursor。 */
    public Map<String, Object> list(String category, String cursor, int limit) {
        List<VOffer> all = vOfferMapper.selectAllOffers();
        List<Map<String, Object>> categories = buildCategories(all);

        // 过滤 + 游标分页（按 id 排序）
        List<VOffer> filtered = all.stream()
                .filter(v -> category == null || category.isEmpty() || "all".equals(category)
                        || str(objectMapper, v.getCategoryJson(), "id").equals(category))
                .filter(v -> cursor == null || cursor.isEmpty() || v.getId().compareTo(cursor) > 0)
                .collect(Collectors.toList());

        boolean hasMore = filtered.size() > limit;
        List<VOffer> page = hasMore ? filtered.subList(0, limit) : filtered;
        List<OfferItemDTO> items = page.stream().map(this::toDTO).collect(Collectors.toList());
        String nextCursor = hasMore ? page.get(page.size() - 1).getId() : null;

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("categories", categories);
        data.put("items", items);
        data.put("next_cursor", nextCursor);
        return data;
    }

    /** 分类列表（含商品数）。 */
    public Map<String, Object> categories() {
        List<Map<String, Object>> categories = buildCategories(vOfferMapper.selectAllOffers());
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("categories", categories);
        return data;
    }

    private List<Map<String, Object>> buildCategories(List<VOffer> all) {
        Map<String, Long> counts = all.stream()
                .collect(Collectors.groupingBy(v -> str(objectMapper, v.getCategoryJson(), "id"), Collectors.counting()));
        return categoryMapper.selectList(null).stream()
                .sorted(Comparator.comparingInt(Category::getSortOrder))
                .map(c -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", c.getId());
                    m.put("name", c.getName());
                    m.put("desc", c.getDescription());
                    m.put("count", counts.getOrDefault(c.getId(), 0L));
                    return m;
                })
                .collect(Collectors.toList());
    }

    /** 单个商品：按 plan.slug 或 offer.id。 */
    public OfferItemDTO get(String key) {
        VOffer v = vOfferMapper.selectByKey(key);
        if (v == null) throw new ApiException(ErrorCode.NOT_FOUND, "商品不存在：" + key);
        return toDTO(v);
    }

    /** 供下单使用的内部查询（含售罄商品，便于给出 NOT_ORDERABLE 原因）。 */
    public VOffer findRaw(String offerId) {
        VOffer v = vOfferMapper.selectForOrder(offerId);
        if (v == null) throw new ApiException(ErrorCode.NOT_FOUND, "商品不存在：" + offerId);
        return v;
    }

    private OfferItemDTO toDTO(VOffer v) {
        OfferItemDTO d = new OfferItemDTO();
        d.setId(v.getId());
        d.setProduct(parseMap(v.getProductJson()));
        d.setPlan(parseMap(v.getPlanJson()));
        d.setCategory(parseMap(v.getCategoryJson()));
        d.setKind(inferKind(v));
        d.setFlow(v.getFlow());
        d.setDeliveryMethod(v.getDeliveryMethod());
        d.setDeliveryMode(v.getDeliveryMode());
        d.setListPriceMinor(v.getListPriceMinor());
        d.setPriceMinor(v.getPriceMinor());
        d.setCurrency(v.getCurrency());
        d.setPayCurrency(v.getPayCurrency());
        d.setPriceTier(v.getPriceTier());
        d.setMaxQuantity(v.getMaxQuantity());
        d.setOrderable(v.getOrderable());
        d.setUnavailableReason(v.getUnavailableReason());
        d.setOfferVersion(v.getOfferVersion());
        d.setSoldCount(v.getSoldCount());
        d.setBadge(v.getBadge());
        d.setFeatured(v.getFeatured());
        d.setTerm(v.getTerm());
        d.setSpecText(v.getSpecText());
        d.setSpecs(parseList(v.getSpecsJson(), new TypeReference<List<List<String>>>() {}));
        d.setIncludes(parseList(v.getIncludesJson(), new TypeReference<List<String>>() {}));
        d.setBuyerRequirements(v.getBuyerRequirements());
        d.setBuyerRequirementsEn(v.getBuyerRequirementsEn());
        d.setAfterSalesDays(v.getAfterSalesDays());
        d.setAfterSalesTerms(v.getAfterSalesTerms());
        d.setAfterSalesTermsEn(v.getAfterSalesTermsEn());
        d.setServiceNotes(parseList(v.getServiceNotesJson(), new TypeReference<List<Map<String, String>>>() {}));
        d.setPaymentOptions(parseList(v.getPaymentOptionsJson(), new TypeReference<List<Map<String, Object>>>() {}));
        List<com.nova.shop.entity.OfferVariant> variants =
                offerVariantMapper.selectList(new com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper<
                        com.nova.shop.entity.OfferVariant>().eq(com.nova.shop.entity.OfferVariant::getOfferId, v.getId())
                        .orderByAsc(com.nova.shop.entity.OfferVariant::getSortOrder));
        List<Map<String, Object>> variantViews = variants.stream().map(vr -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", vr.getId());
            m.put("name", vr.getName());
            m.put("sku", vr.getSku());
            m.put("price_minor", vr.getPriceMinor());
            m.put("list_price_minor", vr.getListPriceMinor());
            m.put("stock_status", vr.getStockStatus());
            m.put("stock_qty", vr.getStockQty());
            m.put("orderable", vr.getOrderable());
            m.put("attributes_json", vr.getAttributesJson());
            m.put("sort_order", vr.getSortOrder());
            m.put("version", vr.getVersion() == null ? 1 : vr.getVersion());
            return m;
        }).toList();
        d.setVariants(variantViews);
        int maxVariantVersion = variants.stream()
                .map(x -> x.getVersion() == null ? 1 : x.getVersion())
                .max(Integer::compareTo).orElse(1);
        d.setOfferVersion(Math.max(v.getOfferVersion() == null ? 1 : v.getOfferVersion(), maxVariantVersion));
        return d;
    }

    /** 视图未直接给 kind，用 delivery_method 推断，与前端 mock 一致。 */
    private String inferKind(VOffer v) {
        String dm = v.getDeliveryMethod();
        if (dm == null) return "service";
        return switch (dm) {
            case "redeem_code" -> "license";
            case "download_link" -> "content";
            case "own_account" -> "subscription";
            default -> "service";
        };
    }

    private Map<String, Object> parseMap(String json) {
        if (json == null || json.isBlank()) return new LinkedHashMap<>();
        try {
            return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }

    private <T> T parseList(String json, TypeReference<T> type) {
        if (json == null || json.isBlank()) return castEmpty(type);
        try {
            return objectMapper.readValue(json, type);
        } catch (Exception e) {
            return castEmpty(type);
        }
    }

    @SuppressWarnings("unchecked")
    private <T> T castEmpty(TypeReference<T> type) {
        return (T) new ArrayList<>();
    }

    private static String str(ObjectMapper om, String json, String key) {
        if (json == null) return "";
        try {
            Map<String, Object> m = om.readValue(json, new TypeReference<Map<String, Object>>() {});
            Object v = m.get(key);
            return v == null ? "" : String.valueOf(v);
        } catch (Exception e) {
            return "";
        }
    }
}
