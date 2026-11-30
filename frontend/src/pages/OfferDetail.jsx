import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb.jsx'
import { getOffer } from '../api/client.js'
import { useApi, Loading } from '../utils/useApi.jsx'
import { formatByMethod, methodLabels, deliveryLabels, formatPrice, visiblePaymentOptions } from '../utils/format.js'

const STOCK_LABELS = {
  in_stock: '有货',
  low_stock: '库存紧张',
  out_of_stock: '暂时无货',
}

function stockInfo(v) {
  if (v.orderable === false) return { label: '已售罄', cls: 'out' }
  if (v.stock_status === 'low_stock') return { label: '库存紧张', cls: 'low' }
  if (v.stock_status === 'out_of_stock') return { label: '暂时无货', cls: 'out' }
  return { label: STOCK_LABELS[v.stock_status] || '有货', cls: 'in' }
}

export default function OfferDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { loading, data, error } = useApi(() => getOffer(slug), [slug])
  const [method, setMethod] = useState(null)
  const [variantId, setVariantId] = useState(null)
  const item = data?.item

  if (loading) return <div className="container section"><Loading text="加载商品详情…" /></div>
  if (error || !item) return (
    <div className="container section">
      <div className="empty-state"><div className="big">◇</div><p>{error?.message || '商品不存在'}</p><Link to="/offers" className="btn btn-outline btn-sm">返回商品列表</Link></div>
    </div>
  )

  const variants = item.variants || []
  const options = visiblePaymentOptions(item.payment_options).filter((p) => p.orderable)
  const selected = options.find((p) => p.method === method) || options[0]
  const selectedVariant = variants.find((v) => v.id === variantId && v.orderable !== false && v.stock_status !== 'out_of_stock')
    || variants.find((v) => v.orderable !== false && v.stock_status !== 'out_of_stock')

  const activeVariantId = selectedVariant?.id || null
  const basePrice = selectedVariant ? selectedVariant.price_minor : selected?.price_minor
  const baseListPrice = selectedVariant ? selectedVariant.list_price_minor : selected?.list_price_minor

  const goCheckout = () => {
    if (!item.orderable || !selected) return
    let url = `/check?offer=${item.id}&method=${selected.method}`
    if (activeVariantId) url += `&variant=${encodeURIComponent(activeVariantId)}`
    navigate(url)
  }

  return (
    <>
      <div className="container page-head">
        <Breadcrumb items={[{ label: '在售商品', to: '/offers' }, { label: item.plan.name }]} />
      </div>

      <div className="container section-sm">
        <div className="detail-layout">
          <div>
            <div className="panel panel-pad">
              <div className="detail-hero">
                {item.product?.image_url
                  ? <div className="detail-cover"><img src={item.product.image_url} alt={item.product.name} /></div>
                  : <div className="detail-icon">N</div>}
                <div>
                  <h1>{item.product?.name || item.plan.name}</h1>
                  <div className="detail-summary">{item.product?.description || `期限：${item.term || '详见商品说明'}`} · 交付：{deliveryLabels[item.delivery_mode]}</div>
                </div>
              </div>
              {item.buyer_requirements && <div className="detail-lead"><strong>买家须知：</strong>{item.buyer_requirements}</div>}

              <div className="alert alert-info small">
                因违反使用条款或自行修改软件导致的故障不在售后范围。请勿将订单链接转发明他人。
              </div>

              <div className="panel-title"><span className="bar" />规格表</div>
              <table className="spec-table">
                <tbody>
                  {item.specs.map(([label, value], i) => (
                    <tr key={i}><td>{label}</td><td>{value}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="panel panel-pad">
              <div className="panel-title"><span className="bar" />包含权益</div>
              <ul className="include-list">
                {item.includes.map((inc) => <li key={inc}><span className="check">✓</span>{inc}</li>)}
              </ul>
            </div>

            <div className="panel panel-pad">
              <div className="panel-title"><span className="bar" />交付说明</div>
              <p className="terms-text">
                {item.delivery_mode === 'stock' && '付款成功后，系统从卡密池自动取出一条激活码并展示在订单页，库存同步减一。'}
                {item.delivery_mode === 'voucher' && (item.flow === 'activation'
                  ? '付款成功后，在订单页填写你的账号注册邮箱（不需要密码），系统校验后自动开通。'
                  : '付款成功后，系统自动生成下载链接并展示在订单页，链接 7 天内有效，可随时重新生成。')}
                {item.delivery_mode === 'manual' && '付款成功后自动创建工单，客服会在 30 分钟内联系你确认需求，交付物记录在订单页。'}
                {' '}付款成功与交付完成是两个独立状态，订单页会分别显示。
              </p>
              <div className="note-line">"{item.badge || '自动交付'}" · 已售 {item.sold_count} 件</div>
            </div>

            <div className="panel panel-pad">
              <div className="panel-title"><span className="bar" />售后条款 · 质保 {item.after_sales_days} 天</div>
              <p className="terms-text">{item.after_sales_terms}</p>
              {item.service_notes?.map((n) => <p className="terms-text mt-8" key={n.title}><strong>{n.title}：</strong>{n.body}</p>)}
            </div>

            <div className="panel panel-pad">
              <div className="inline-links">
                <Link to="/help/methods">支付帮助</Link>
                <Link to={item.flow === 'activation' ? '/help/session' : '/help/activation'}>交付说明</Link>
                <Link to="/help/refund">退款帮助</Link>
                <Link to="/help/find-order">找回订单</Link>
              </div>
            </div>
          </div>

          <div className="buy-box">
            <div className="panel panel-pad">
              {!item.orderable && <div className="alert alert-warn">{item.unavailable_reason}</div>}

              {variants.length > 0 && (
                <div className="variant-section">
                  <label className="field-label">商品规格</label>
                  <div className="variant-grid">
                    {variants.map((v) => {
                      const stock = stockInfo(v)
                      const selectable = v.orderable !== false && v.stock_status !== 'out_of_stock'
                      return (
                        <button
                          key={v.id}
                          type="button"
                          className={`variant-card ${activeVariantId === v.id ? 'active' : ''} ${!selectable ? 'disabled' : ''}`}
                          disabled={!selectable || !item.orderable}
                          onClick={() => setVariantId(v.id)}
                          title={v.attributes ? JSON.stringify(v.attributes) : undefined}
                        >
                          <span className="variant-name">{v.name}</span>
                          <span className="variant-price">{formatPrice(v.price_minor)}</span>
                          <span className={`variant-stock ${stock.cls}`}>{stock.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="buy-price">
                <span className="amount">{formatPrice(basePrice)}</span>
                {baseListPrice != null && <span className="list">{formatPrice(baseListPrice)}</span>}
              </div>
              <div className="buy-meta">
                {selectedVariant ? '已按所选规格计价 · 下单时校验价格' : '价格以结算页为准 · 下单时校验价格'}
              </div>

              <label className="field-label">选择支付方式</label>
              <div className="pay-options">
                {visiblePaymentOptions(item.payment_options).map((p) => (
                  <button
                    key={p.method}
                    className={`pay-option ${selected?.method === p.method ? 'active' : ''} ${!p.orderable ? 'disabled' : ''}`}
                    disabled={!p.orderable || !item.orderable}
                    onClick={() => setMethod(p.method)}
                  >
                    <span className="pay-radio" />
                    <span className={`pay-logo ${p.method}`}>{p.method === 'alipay' ? '支' : '微'}</span>
                    <span className="pay-info">
                      <span className="pay-name">{methodLabels[p.method]}</span>
                      <span className="pay-sub">{selectedVariant ? '即时到账 · 已按规格计价' : '即时到账'}</span>
                    </span>
                    <span className="pay-price">{formatByMethod(selectedVariant ? selectedVariant.price_minor : p.price_minor, p.method)}</span>
                  </button>
                ))}
              </div>

              <button className="btn btn-primary btn-lg btn-block" onClick={goCheckout} disabled={!item.orderable || !selected}>
                {item.orderable ? '立即购买' : '暂时售罄'}
              </button>
              <p className="field-hint" style={{ textAlign: 'center' }}>
                无需注册，只需填写联系邮箱 · 订单链接发到邮箱
              </p>
            </div>

            <div className="panel panel-pad mt-0" style={{ marginTop: 18 }}>
              <div className="kv-list">
                <div className="kv"><span className="k">交付方式</span><span className="v">{deliveryLabels[item.delivery_mode]}</span></div>
                <div className="kv"><span className="k">质保时长</span><span className="v">{item.after_sales_days} 天</span></div>
                <div className="kv"><span className="k">已售</span><span className="v">{item.sold_count}</span></div>
                <div className="kv"><span className="k">限量</span><span className="v">每人 {item.max_quantity} 件</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
