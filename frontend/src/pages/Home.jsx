import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import FaqList from '../components/FaqList.jsx'
import { getOffers } from '../api/client.js'
import { faqs } from '../data/offers.js'
import { useApi, Loading } from '../utils/useApi.jsx'
import { formatPrice, visiblePaymentOptions } from '../utils/format.js'

export default function Home() {
  const { loading, data } = useApi(() => getOffers(), [])
  const items = data?.items || []
  const featured = items.slice(0, 4)
  const totalSold = items.reduce((sum, it) => sum + it.sold_count, 0)

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-grid">
            <div>
              <span className="eyebrow">数字商品 · 自动交付 · 免登录下单</span>
              <h1>把时间留给创造，<br /><span className="grad">授权的事交给我们</span></h1>
              <p className="hero-lead">
                Nova 数字商城提供自有软件授权、自制数字内容与人工服务。
                选好商品、填一个邮箱，付款后自动交付——没有注册流程，没有冗长等待。
              </p>
              <div className="hero-actions">
                <Link to="/offers" className="btn btn-primary btn-lg">浏览在售商品</Link>
                <Link to="/help/how" className="btn btn-outline btn-lg">了解购买流程</Link>
                <Link to="/query" className="btn btn-ghost btn-lg">查订单 →</Link>
              </div>
              <div className="hero-trust">
                <div className="trust-item"><span className="trust-num">{totalSold.toLocaleString()}+</span><span className="trust-label">累计交付</span></div>
                <div className="trust-item"><span className="trust-num">5 分钟</span><span className="trust-label">平均交付时长</span></div>
                <div className="trust-item"><span className="trust-num">30 天</span><span className="trust-label">最长质保</span></div>
                <div className="trust-item"><span className="trust-num">0</span><span className="trust-label">注册步骤</span></div>
              </div>
            </div>
            <div className="hero-card">
              <div className="hero-card-title">当前热销 · 实时报价</div>
              {loading ? <Loading text="读取报价…" /> : featured.map((it) => (
                <div className="hero-line" key={it.id}>
                  <span className="hero-line-name">{it.product.name} · {it.term}</span>
                  <span className="hero-line-price">{formatPrice(Math.min(...visiblePaymentOptions(it.payment_options).filter((p) => p.orderable).map((p) => p.price_minor)))}</span>
                </div>
              ))}
              <Link to="/offers" className="btn btn-ghost btn-sm btn-block mt-16">查看全部商品 →</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">Catalog</div>
              <h2>在售商品与当前报价</h2>
              <p>价格以人民币分计价，展示时换算为元；下单时会再次校验报价版本。</p>
            </div>
            <Link to="/offers" className="btn btn-outline btn-sm">全部分类 →</Link>
          </div>
          {loading ? <Loading text="加载商品…" /> : (
            <div className="product-grid">{items.slice(0, 6).map((it) => <ProductCard item={it} key={it.id} />)}</div>
          )}
        </div>
      </section>

      <section className="section section-sm" id="faq">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">FAQ</div>
              <h2>常见问题</h2>
              <p>下单前最关心的价格、交付、售后与账号安全问题，都在这里。</p>
            </div>
            <Link to="/help" className="btn btn-outline btn-sm">帮助中心 →</Link>
          </div>
          <FaqList faqs={faqs} defaultOpen={0} />
        </div>
      </section>
    </>
  )
}
