import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Modal, Field, Pagination, Empty, fmtMoney, fmtDate } from '../components/Ui.jsx'
import ImageUploader from '../components/ImageUploader.jsx'

const STOCK_LABEL = {
  in_stock: '有货', low_stock: '库存紧张', out_of_stock: '缺货',
}
const CATEGORY_LABEL = {
  license: '软件授权', content: '数字内容', service: '人工服务', partner: '合作伙伴',
  subscription: '订阅服务', chatgpt: 'ChatGPT', codex: 'Codex额度', muse: 'Muse账号',
  agent: '招收代理', test: '测试',
}
const KIND_LABEL = {
  license: '软件授权', content: '数字内容', service: '人工服务', subscription: '订阅服务',
}
const DELIVERY_METHOD_LABEL = {
  redeem_code: '卡密兑换', download_link: '下载链接', own_account: '自有账号开通', manual: '人工服务',
}
const DELIVERY_MODE_LABEL = {
  stock: '库存卡密', voucher: '下载券', activation: '账号开通', manual: '人工处理',
}
const STATUS_LABEL = { active: '上架', archived: '归档' }
const asList = (r) => Array.isArray(r) ? r : (r?.items || [])

const emptyVariant = () => ({
  id: '', name: '', sku: '', price_minor: 0, list_price_minor: 0,
  stock_status: 'in_stock', stock_qty: 0, orderable: true,
  // 保留字段仅用于兼容旧数据，不在界面展示
  attributes_json: '{}', sort_order: 0,
})

const emptyForm = () => ({
  id: '', name: '', sku: '', slug: '', category_id: 'license', kind: 'license',
  description: '', image_url: '', status: 'active', delivery_method: 'redeem_code', delivery_mode: 'stock',
  price_minor: 0, list_price_minor: 0, orderable: true, featured: false, badge: '',
  payment_options: [
    { method: 'alipay', price_minor: 0, orderable: true },
    { method: 'wechat', price_minor: 0, orderable: true },
  ],
})

export default function Products() {
  const [data, setData] = useState(null)
  const [page, setPage] = useState(1)
  const [keyword, setKeyword] = useState('')
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [variantModal, setVariantModal] = useState(null) // { offerId, productName }
  const [variants, setVariants] = useState(null)
  const [variantForm, setVariantForm] = useState(null)
  const [variantErr, setVariantErr] = useState('')
  const [variantSaving, setVariantSaving] = useState(false)

  const load = () => api.products(page, 10, keyword).then(setData).catch(e => setErr(e.message))
  useEffect(() => { load() }, [page])

  function search(e) { e.preventDefault(); setPage(1); load() }
  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function edit(product) {
    if (!product) { setForm(emptyForm()); return }
    const offer = product.offers?.[0]
    setForm({
      id: product.id, name: product.name, sku: product.sku, slug: product.slug,
      category_id: product.category_id, kind: product.kind, description: product.description || '',
      image_url: product.image_url || '',
      status: product.status, delivery_method: offer?.delivery_method || 'redeem_code',
      delivery_mode: offer?.delivery_mode || 'stock', price_minor: offer?.price_minor ?? 0,
      list_price_minor: offer?.list_price_minor ?? 0, orderable: offer?.orderable ?? true,
      featured: offer?.featured ?? false, badge: offer?.badge || '',
      payment_options: [],
    })
  }

  async function save() {
    setSaving(true); setErr('')
    try {
      await api.saveProduct(form)
      setForm(null); load()
    } catch (e) { setErr(e.message) } finally { setSaving(false) }
  }

  async function del(id) {
    if (!confirm('确定删除该商品及其报价/方案？历史订单不受影响。')) return
    try { await api.deleteProduct(id); load() } catch (e) { setErr(e.message) }
  }

  // ---- 规格管理 ----
  function openVariants(product) {
    const offerId = product.offers?.[0]?.id
    if (!offerId) { setErr('该商品暂无报价，无法管理规格'); return }
    setErr('')
    setVariantModal({ offerId, productName: product.name })
    setVariants(null)
    setVariantForm(null)
    setVariantErr('')
    api.variants(offerId).then(r => setVariants(asList(r))).catch(e => setVariantErr(e.message))
  }

  function closeVariants() {
    setVariantModal(null); setVariants(null); setVariantForm(null); setVariantErr('')
  }

  function editVariant(v) {
    setVariantErr('')
    if (!v) { setVariantForm(emptyVariant()); return }
    setVariantForm({
      id: v.id, name: v.name || '', sku: v.sku || '',
      price_minor: v.price_minor ?? 0, list_price_minor: v.list_price_minor ?? 0,
      stock_status: v.stock_status || 'in_stock', stock_qty: v.stock_qty ?? 0,
      orderable: !!v.orderable,
      attributes_json: typeof v.attributes_json === 'string' ? v.attributes_json : '{}',
      sort_order: v.sort_order ?? 0,
    })
  }

  function setVariant(k, v) { setVariantForm(f => ({ ...f, [k]: v })) }

  async function saveVariant() {
    const body = {
      name: variantForm.name, sku: variantForm.sku,
      price_minor: Number(variantForm.price_minor) || 0,
      list_price_minor: Number(variantForm.list_price_minor) || 0,
      stock_status: variantForm.stock_status,
      stock_qty: Number(variantForm.stock_qty) || 0,
      orderable: !!variantForm.orderable,
      // 界面已移除该字段，这里只回传原值，保证后端兼容且不清空旧数据
      attributes_json: variantForm.attributes_json || '{}',
      sort_order: Number(variantForm.sort_order) || 0,
    }
    if (variantForm.id) body.id = variantForm.id
    setVariantSaving(true); setVariantErr('')
    try {
      await api.saveVariant(variantModal.offerId, body)
      setVariantForm(null)
      const r = await api.variants(variantModal.offerId)
      setVariants(asList(r))
    } catch (e) { setVariantErr(e.message) } finally { setVariantSaving(false) }
  }

  async function delVariant(v) {
    if (!confirm('确定删除该规格？')) return
    setVariantErr('')
    try {
      await api.deleteVariant(variantModal.offerId, v.id)
      if (variantForm?.id === v.id) setVariantForm(null)
      const r = await api.variants(variantModal.offerId)
      setVariants(asList(r))
    } catch (e) { setVariantErr(e.message) }
  }

  return (
    <div>
      <div className="page-head">
        <h1>商品管理</h1>
        <button className="btn primary" onClick={() => edit(null)}>+ 新建商品</button>
      </div>
      {err && <div className="alert error">{err}</div>}
      <Card>
        <form className="toolbar" onSubmit={search}>
          <input placeholder="搜索名称 / SKU / Slug" value={keyword} onChange={e => setKeyword(e.target.value)} />
          <button className="btn">搜索</button>
        </form>
        {!data ? <div className="center-loading">加载中…</div> : data.items?.length ? (
          <>
            <table className="table">
              <thead><tr><th>SKU / 名称</th><th>分类</th><th>报价</th><th>报价数</th><th>交付</th><th>状态</th><th>操作</th></tr></thead>
              <tbody>
                {data.items.map(p => {
                  const o = p.offers?.[0]
                  return (
                    <tr key={p.id}>
                      <td><strong>{p.name}</strong><br/><code className="sub">{p.sku}</code></td>
                      <td>{CATEGORY_LABEL[p.category_id] || p.category_id}</td>
                      <td>{fmtMoney(o?.price_minor)} <span className="sub">/ {o?.id}</span></td>
                      <td className="sub">{p.offer_count ?? 0} 个报价</td>
                      <td>{DELIVERY_MODE_LABEL[o?.delivery_mode] || o?.delivery_mode || '—'}</td>
                      <td><span className={`tag ${o?.orderable ? 'green' : 'gray'}`}>{o?.orderable ? '在售' : '下架'}</span></td>
                      <td className="actions">
                        <button className="link" onClick={() => edit(p)}>编辑</button>
                        <button className="link" onClick={() => openVariants(p)}>规格</button>
                        <button className="link danger" onClick={() => del(p.id)}>删除</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Pagination page={page} pages={data.pages} onPage={setPage} />
          </>
        ) : <Empty text="暂无商品，点击右上角新建" />}
      </Card>

      {form && (
        <Modal title={form.id && data?.items?.some(p => p.id === form.id) ? '编辑商品' : '新建商品'} onClose={() => setForm(null)} width={760}>
          <div className="form-grid">
            <Field label="商品 ID（英文标识，如 tk-plus）"><input value={form.id} onChange={e => set('id', e.target.value)} disabled={!!data?.items?.some(p => p.id === form.id)} placeholder="tk-plus" /></Field>
            <Field label="商品分类"><select value={form.category_id} onChange={e => set('category_id', e.target.value)}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="名称"><input value={form.name} onChange={e => set('name', e.target.value)} /></Field>
            <Field label="SKU"><input value={form.sku} onChange={e => set('sku', e.target.value)} /></Field>
            <Field label="Slug（URL）"><input value={form.slug} onChange={e => set('slug', e.target.value)} /></Field>
            <Field label="商品类型"><select value={form.kind} onChange={e => set('kind', e.target.value)}>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="交付方式"><select value={form.delivery_method} onChange={e => set('delivery_method', e.target.value)}>{Object.entries(DELIVERY_METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="交付模式"><select value={form.delivery_mode} onChange={e => set('delivery_mode', e.target.value)}>{Object.entries(DELIVERY_MODE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="售价（元）" hint="输入元，系统自动换算为分"><input type="number" step="0.01" value={form.price_minor ? (form.price_minor / 100).toFixed(2) : ''} onChange={e => set('price_minor', Math.round(Number(e.target.value) * 100))} /></Field>
            <Field label="划线价（元）"><input type="number" step="0.01" value={form.list_price_minor ? (form.list_price_minor / 100).toFixed(2) : ''} onChange={e => set('list_price_minor', Math.round(Number(e.target.value) * 100))} /></Field>
            <Field label="徽标"><input value={form.badge} onChange={e => set('badge', e.target.value)} placeholder="热销" /></Field>
            <Field label="商品状态" hint="下架后前台不再展示"><select value={form.orderable ? 'on' : 'off'} onChange={e => set('orderable', e.target.value === 'on')}><option value="on">上架</option><option value="off">下架</option></select></Field>
          </div>
          <Field label="商品图片" hint="上传后前台商品详情会展示该图片">
            <ImageUploader value={form.image_url} onChange={(v) => set('image_url', v)} />
          </Field>
          <Field label="描述"><textarea rows={2} value={form.description} onChange={e => set('description', e.target.value)} /></Field>
          <div className="checkboxes">
            <label><input type="checkbox" checked={form.featured} onChange={e => set('featured', e.target.checked)} /> 首页推荐</label>
          </div>
          {!data?.items?.some(p => p.id === form.id) && (
            <div className="pay-options">
              <h4>支付渠道报价（新建时初始化，后续在数据库改价会自动 +版本）</h4>
              {form.payment_options.map((po, i) => (
                <div className="po-row" key={po.method}>
                  <select value={po.method} onChange={e => setForm(f => { const a = [...f.payment_options]; a[i] = { ...a[i], method: e.target.value }; return { ...f, payment_options: a } })}>
                    <option value="alipay">支付宝</option><option value="wechat">微信支付</option>
                  </select>
                  <input type="number" step="0.01" placeholder="价格（元）" value={po.price_minor ? (po.price_minor / 100).toFixed(2) : ''} onChange={e => setForm(f => { const a = [...f.payment_options]; a[i] = { ...a[i], price_minor: Math.round(Number(e.target.value) * 100) }; return { ...f, payment_options: a } })} />
                </div>
              ))}
              <small className="muted">提示：新建商品的渠道价若留 0，会按上方售价填充。</small>
            </div>
          )}
          <div className="modal-foot">
            <button className="btn" onClick={() => setForm(null)}>取消</button>
            <button className="btn primary" onClick={save} disabled={saving || !form.id || !form.name}>{saving ? '保存中…' : '保存'}</button>
          </div>
        </Modal>
      )}

      {variantModal && (
        <Modal title={`规格管理 · ${variantModal.productName}`} onClose={closeVariants} width={900}>
          {variantErr && <div className="alert error">{variantErr}</div>}
          <div className="variant-toolbar">
            <span className="muted sub">报价 ID：{variantModal.offerId}</span>
            <button className="btn primary" onClick={() => editVariant(null)}>+ 新增规格</button>
          </div>
          {!variants ? <div className="center-loading">加载中…</div> : variants.length ? (
            <table className="table compact">
              <thead><tr><th>名称 / SKU</th><th>售价</th><th>划线价</th><th>库存</th><th>库存状态</th><th>下单</th><th>排序</th><th>操作</th></tr></thead>
              <tbody>
                {variants.map(v => (
                  <tr key={v.id}>
                    <td><strong>{v.name}</strong><br/><code className="sub">{v.sku}</code></td>
                    <td>{fmtMoney(v.price_minor)}</td>
                    <td>{fmtMoney(v.list_price_minor)}</td>
                    <td>{v.stock_qty ?? 0}</td>
                    <td><span className={`tag ${v.stock_status === 'in_stock' ? 'green' : v.stock_status === 'low_stock' ? 'orange' : 'gray'}`}>{STOCK_LABEL[v.stock_status] || v.stock_status || '—'}</span></td>
                    <td><span className={`tag ${v.orderable ? 'green' : 'gray'}`}>{v.orderable ? '可下单' : '不可下单'}</span></td>
                    <td className="sub">{v.sort_order ?? 0}</td>
                    <td className="actions">
                      <button className="link" onClick={() => editVariant(v)}>编辑</button>
                      <button className="link danger" onClick={() => delVariant(v)}>删除</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty text="暂无规格，点击右上角新增" />}

          {variantForm && (
            <div className="variant-form">
              <h4>{variantForm.id ? '编辑规格' : '新增规格'}</h4>
              <div className="form-grid">
                <Field label="名称"><input value={variantForm.name} onChange={e => setVariant('name', e.target.value)} /></Field>
                <Field label="SKU"><input value={variantForm.sku} onChange={e => setVariant('sku', e.target.value)} /></Field>
                <Field label="售价（元）"><input type="number" step="0.01" value={variantForm.price_minor ? (variantForm.price_minor / 100).toFixed(2) : ''} onChange={e => setVariant('price_minor', Math.round(Number(e.target.value) * 100))} /></Field>
                <Field label="划线价（元）"><input type="number" step="0.01" value={variantForm.list_price_minor ? (variantForm.list_price_minor / 100).toFixed(2) : ''} onChange={e => setVariant('list_price_minor', Math.round(Number(e.target.value) * 100))} /></Field>
                <Field label="库存状态">
                  <select value={variantForm.stock_status} onChange={e => setVariant('stock_status', e.target.value)}>
                    <option value="in_stock">有货</option>
                    <option value="low_stock">库存紧张</option>
                    <option value="out_of_stock">缺货</option>
                  </select>
                </Field>
                <Field label="库存数量"><input type="number" value={variantForm.stock_qty} onChange={e => setVariant('stock_qty', +e.target.value)} /></Field>
                <Field label="排序"><input type="number" value={variantForm.sort_order} onChange={e => setVariant('sort_order', +e.target.value)} /></Field>
              </div>
              <div className="checkboxes">
                <label><input type="checkbox" checked={variantForm.orderable} onChange={e => setVariant('orderable', e.target.checked)} /> 可下单</label>
              </div>
              <div className="modal-foot">
                <button className="btn" onClick={() => setVariantForm(null)}>取消</button>
                <button className="btn primary" onClick={saveVariant} disabled={variantSaving || !variantForm.name}>{variantSaving ? '保存中…' : '保存规格'}</button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}
