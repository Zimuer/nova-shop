import { Link } from 'react-router-dom'
import BrandIcon from './BrandIcon.jsx'
import { formatPrice, methodLabels, visiblePaymentOptions } from '../utils/format.js'

export default function ProductCard({ item }) {
  const unavailable = !item.orderable
  const payOptions = visiblePaymentOptions(item.payment_options).filter((p) => p.orderable)
  const minPrice = payOptions.length ? Math.min(...payOptions.map((p) => p.price_minor)) : 0
  const name = item.product?.name || item.plan?.name || '商品'
  const desc = item.product?.description || item.spec_text || ''

  return (
    <article className={`product-card yy9-card ${unavailable ? 'unavailable' : ''}`}>
      <div className="yy9-card-top">
        <BrandIcon item={item} />
        <span className={`yy9-corner ${unavailable ? 'soldout' : ''}`}>
          {unavailable ? '已售罄' : '推荐'}
        </span>
      </div>

      <h3 className="yy9-card-name">
        <Link to={`/offers/${item.plan.slug}`}>{name}</Link>
      </h3>

      <div className="yy9-card-tags">
        <span className="yy9-tag blue">自动发货</span>
        <span className="yy9-tag green">质保30天</span>
      </div>

      {desc && <p className="yy9-card-desc">{desc}</p>}

      <div className="yy9-card-foot">
        <div className="yy9-price">
          <span className="yy9-price-label">到手价</span>
          <span className="yy9-price-value">{formatPrice(minPrice)}</span>
        </div>
        <div className="yy9-card-foot-right">
          <span className="yy9-sold">已售 {item.sold_count}</span>
          <Link to={`/offers/${item.plan.slug}`} className="yy9-detail-link">查看详情 →</Link>
        </div>
      </div>
    </article>
  )
}
