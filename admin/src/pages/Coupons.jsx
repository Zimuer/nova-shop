import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Modal, Field, Empty, fmtMoney } from '../components/Ui.jsx'

const TYPE_LABEL = { fixed: '固定金额', percent: '百分比' }

// 页面用「元」录入，提交时换算成「分」
const toYuan = (minor) => (minor === null || minor === undefined || minor === '' ? '' : String(minor / 100))
const toMinor = (yuan) => Math.round((Number(yuan) || 0) * 100)
const toLocalInput = (s) => (s ? String(s).slice(0, 16) : '')

const emptyForm = () => ({
  id: '', code: '', title: '', type: 'fixed',
  amount_yuan: '', max_discount_yuan: '', min_spend_yuan: '',
  valid_from: '', valid_until: '',
  total_limit: 0, per_user_limit: 1, scope_offer_id: '', enabled: true,
})

export default function Coupons() {
  const [list, setList] = useState(null)
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)

  const load = () => api.coupons().then(r => setList(Array.isArray(r) ? r : (r.items || []))).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])

  function edit(c) {
    if (!c) { setForm(emptyForm()); return }
    setForm({
      id: c.id, code: c.code || '', title: c.title || '', type: c.type || 'fixed',
      amount_yuan: toYuan(c.amount_minor),
      max_discount_yuan: toYuan(c.max_discount_minor),
      min_spend_yuan: toYuan(c.min_spend_minor),
      valid_from: toLocalInput(c.valid_from), valid_until: toLocalInput(c.valid_until),
      total_limit: c.total_limit ?? 0, per_user_limit: c.per_user_limit ?? 1,
      scope_offer_id: c.scope_offer_id || '', enabled: !!c.enabled,
    })
  }

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function save() {
    const body = {
      code: form.code, title: form.title, type: form.type,
      amount_minor: toMinor(form.amount_yuan),
      max_discount_minor: toMinor(form.max_discount_yuan),
      min_spend_minor: toMinor(form.min_spend_yuan),
      valid_from: form.valid_from, valid_until: form.valid_until,
      total_limit: Number(form.total_limit) || 0,
      per_user_limit: Number(form.per_user_limit) || 0,
      scope_offer_id: form.scope_offer_id, enabled: !!form.enabled,
    }
    if (form.id) body.id = form.id
    setSaving(true); setErr('')
    try { await api.saveCoupon(body); setForm(null); load() }
    catch (e) { setErr(e.message) } finally { setSaving(false) }
  }

  async function del(id) {
    if (!confirm('确定删除该优惠券？')) return
    try { await api.deleteCoupon(id); load() } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="page-head">
        <h1>优惠券管理</h1>
        <button className="btn primary" onClick={() => edit(null)}>+ 新建优惠券</button>
      </div>
      {err && <div className="alert error">{err}</div>}
      <Card>
        {!list ? <div className="center-loading">加载中…</div> : list.length ? (
          <table className="table">
            <thead><tr>
              <th>券码</th><th>标题</th><th>类型</th><th>面额</th><th>门槛</th>
              <th>有效期</th><th>已用 / 总量</th><th>状态</th><th>操作</th>
            </tr></thead>
            <tbody>
              {list.map(c => (
                <tr key={c.id}>
                  <td><code>{c.code}</code></td>
                  <td><strong>{c.title || '—'}</strong></td>
                  <td>{TYPE_LABEL[c.type] || c.type}</td>
                  <td>{c.type === 'percent' ? `${(c.amount_minor || 0) / 100}%` : fmtMoney(c.amount_minor)}</td>
                  <td>{c.min_spend_minor ? fmtMoney(c.min_spend_minor) : '无门槛'}</td>
                  <td className="sub">{c.valid_from ? String(c.valid_from).slice(0, 10) : '—'} ~ {c.valid_until ? String(c.valid_until).slice(0, 10) : '—'}</td>
                  <td>{c.used_count ?? 0} / {c.total_limit ? c.total_limit : '不限'}</td>
                  <td><span className={`tag ${c.enabled ? 'green' : 'gray'}`}>{c.enabled ? '启用' : '停用'}</span></td>
                  <td className="actions">
                    <button className="link" onClick={() => edit(c)}>编辑</button>
                    <button className="link danger" onClick={() => del(c.id)}>删除</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty text="暂无优惠券，点击右上角新建" />}
      </Card>

      {form && (
        <Modal title={form.id ? '编辑优惠券' : '新建优惠券'} onClose={() => setForm(null)} width={720}>
          <div className="form-grid">
            <Field label="券码"><input value={form.code} onChange={e => set('code', e.target.value)} placeholder="SUMMER2026" /></Field>
            <Field label="标题"><input value={form.title} onChange={e => set('title', e.target.value)} /></Field>
            <Field label="类型">
              <select value={form.type} onChange={e => set('type', e.target.value)}>
                <option value="fixed">fixed 固定金额</option>
                <option value="percent">percent 百分比</option>
              </select>
            </Field>
            <Field label={form.type === 'percent' ? '折扣比例（%）' : '面额（元）'} hint="提交时自动换算成分">
              <input type="number" step="0.01" value={form.amount_yuan} onChange={e => set('amount_yuan', e.target.value)} />
            </Field>
            <Field label="最大折扣（元）" hint="0 表示不限"><input type="number" step="0.01" value={form.max_discount_yuan} onChange={e => set('max_discount_yuan', e.target.value)} /></Field>
            <Field label="使用门槛（元）" hint="0 表示无门槛"><input type="number" step="0.01" value={form.min_spend_yuan} onChange={e => set('min_spend_yuan', e.target.value)} /></Field>
            <Field label="生效时间"><input type="datetime-local" value={form.valid_from} onChange={e => set('valid_from', e.target.value)} /></Field>
            <Field label="失效时间"><input type="datetime-local" value={form.valid_until} onChange={e => set('valid_until', e.target.value)} /></Field>
            <Field label="发放总量" hint="0 表示不限"><input type="number" value={form.total_limit} onChange={e => set('total_limit', +e.target.value)} /></Field>
            <Field label="每人限领"><input type="number" value={form.per_user_limit} onChange={e => set('per_user_limit', +e.target.value)} /></Field>
            <Field label="适用商品 offer_id" hint="留空表示全场通用"><input value={form.scope_offer_id} onChange={e => set('scope_offer_id', e.target.value)} /></Field>
          </div>
          <div className="checkboxes">
            <label><input type="checkbox" checked={form.enabled} onChange={e => set('enabled', e.target.checked)} /> 启用</label>
          </div>
          <div className="modal-foot">
            <button className="btn" onClick={() => setForm(null)}>取消</button>
            <button className="btn primary" onClick={save} disabled={saving || !form.code}>{saving ? '保存中…' : '保存'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
