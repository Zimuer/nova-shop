package com.nova.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.nova.shop.entity.RedeemCode;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

public interface RedeemCodeMapper extends BaseMapper<RedeemCode> {

    /**
     * 原子取卡：并发安全的核心是 FOR UPDATE SKIP LOCKED。
     * 返回一条可用卡密并立即锁定为 locked 状态，避免超卖（文档 §8.3 第 5 条）。
     */
    @Select("""
        SELECT id, offer_id, code, status, order_id, locked_at, used_at, created_at
        FROM redeem_codes
        WHERE offer_id = #{offerId} AND status = 'available'
        ORDER BY id ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
        """)
    RedeemCode lockOneAvailable(@Param("offerId") String offerId);

    @Update("""
        UPDATE redeem_codes
        SET status = #{status}, order_id = #{orderId},
            locked_at = CASE WHEN #{status} = 'locked' THEN now() ELSE locked_at END,
            used_at   = CASE WHEN #{status} = 'used' THEN now() ELSE used_at END
        WHERE id = #{id}
        """)
    int updateStatus(@Param("id") Long id, @Param("status") String status, @Param("orderId") Long orderId);
}
