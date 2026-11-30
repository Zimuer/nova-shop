package com.nova.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.nova.shop.entity.VOffer;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

public interface VOfferMapper extends BaseMapper<VOffer> {

    /** JSONB 列显式别名对齐实体属性名（productJson/planJson 等），避免 SELECT * 映射为空。 */
    String COLS = """
        id, flow, delivery_method, delivery_mode,
        list_price_minor, price_minor, currency, pay_currency, price_tier,
        max_quantity, orderable, unavailable_reason, sold_count, badge, featured,
        term, spec_text, service_notes_json,
        buyer_requirements, buyer_requirements_en, after_sales_days,
        after_sales_terms, after_sales_terms_en, offer_version, updated_at,
        product AS product_json, plan AS plan_json, category AS category_json,
        specs AS specs_json, includes AS includes_json,
        payment_options AS payment_options_json
        """;

    /** 商品列表：分类过滤 + 游标分页（按 id 排序，游标即上一页最后一条的 id）。 */
    @Select("<script>" +
            "SELECT " + COLS + " FROM v_offers " +
            "<where>" +
            "  <if test=\"category != null and category != '' and category != 'all'\">" +
            "    AND category ->> 'id' = #{category} " +
            "  </if>" +
            "  <if test=\"cursor != null and cursor != ''\">" +
            "    AND id &gt; #{cursor} " +
            "  </if>" +
            "</where>" +
            "ORDER BY id ASC LIMIT #{limit}" +
            "</script>")
    List<VOffer> selectPage(@Param("category") String category,
                            @Param("cursor") String cursor,
                            @Param("limit") int limit);

    /** 全量（用于计算分类计数，数据量小，直接取）。 */
    @Select("SELECT " + COLS + " FROM v_offers ORDER BY id ASC")
    List<VOffer> selectAllOffers();

    /** 按 offer.id 或 plan.slug 查单个商品。 */
    @Select("SELECT " + COLS + " FROM v_offers WHERE id = #{key} OR plan ->> 'slug' = #{key} LIMIT 1")
    VOffer selectByKey(@Param("key") String key);

    /** 下单用：直接从 offers 查（含售罄商品，便于给出 NOT_ORDERABLE 原因）。 */
    @Select("""
        SELECT o.id, o.flow, o.delivery_method, o.delivery_mode,
               o.list_price_minor, o.price_minor, o.currency, o.pay_currency,
               o.price_tier, o.max_quantity, o.orderable, o.unavailable_reason,
               o.sold_count, o.badge, o.featured, o.term, o.spec_text,
               o.service_notes_json,
               to_jsonb(p) AS product_json,
               to_jsonb(pl) AS plan_json,
               to_jsonb(c) AS category_json,
               pl.specs_json, pl.includes_json,
               (SELECT max(po.version) FROM payment_options po WHERE po.offer_id = o.id) AS offer_version,
               (SELECT jsonb_agg(jsonb_build_object(
                    'method', po.method, 'price_minor', po.price_minor,
                    'list_price_minor', po.list_price_minor, 'usdt_minor', po.usdt_minor,
                    'offer_version', po.version, 'orderable', po.orderable,
                    'activation_region', po.activation_region) ORDER BY po.id)
                FROM payment_options po WHERE po.offer_id = o.id) AS payment_options_json,
               o.updated_at
        FROM offers o
        JOIN products p ON p.id = o.product_id
        JOIN plans pl ON pl.id = o.plan_id
        JOIN categories c ON c.id = o.category_id
        WHERE o.id = #{offerId}
        """)
    VOffer selectForOrder(@Param("offerId") String offerId);
}
