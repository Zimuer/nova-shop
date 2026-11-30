import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Modal, Field, Pagination, Empty, fmtDate } from '../components/Ui.jsx'

export default function Codes() {
  const [data, setData] = useState(null)
  const [page, setPage] = useState(1)
  const [offerId, setOfferId] = useState('')
  const [form, setForm] = useState(null)
  const [result, setResult] = useState(null)
  const [err, setErr] = useState('')
  const load = () => api.codes(page, 20, offerId).then(setData).catch(e => setErr(e.message))
  useEffect(() => { load() }, [page, offerId])

  async function save() {
    try {
      const r = await api.importCodes(form.offer_id, form.codes.split('\n').map(s => s.trim()).filter(Boolean))
      setResult(r); setForm(null); load()
    } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="page-head">
        <h1>卡密库存</h1>
        <button className="btn primary" onClick={() => { setResult(null); setForm({ offer_id: offerId || 'off_nova-pro-1y', codes: '' }) }}>+ 导入卡密</button>
      </div>
      {err && <div className="alert error">{err}</div>}
      {result && <div className="alert success">成功导入 {result.added} 张，跳过 {result.skipped} 张（重复或空行）</div>}
      <Card>
        <div className="toolbar">
          <input placeholder="按 offer_id 筛选，如 off_nova-pro-1y" value={offerId} onChange={e => { setOfferId(e.target.value); setPage(1) }} />
        </div>
        {!data ? <div className="center-loading">加载中…</div> : data.items?.length ? (
          <>
            <table className="table">
              <thead><tr><th>ID</th><th>Offer</th><th>卡密</th><th>状态</th><th>订单</th><th>创建时间</th></tr></thead>
              <tbody>
                {data.items.map(c => (
                  <tr key={c.id}>
                    <td>{c.id}</td><td className="sub">{c.offer_id}</td>
                    <td><code>{c.code}</code></td>
                    <td><span className={`tag ${c.status === 'available' ? 'green' : c.status === 'used' ? 'gray' : 'orange'}`}>{c.status}</span></td>
                    <td className="sub">{c.order_id || '—'}</td>
                    <td className="sub">{fmtDate(c.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} pages={data.pages} onPage={setPage} />
          </>
        ) : <Empty text="暂无卡密，点击右上角导入" />}
      </Card>
      {form && (
        <Modal title="批量导入卡密" onClose={() => setForm(null)}>
          <Field label="Offer ID"><input value={form.offer_id} onChange={e => setForm({ ...form, offer_id: e.target.value })} /></Field>
          <Field label="卡密列表" hint="每行一张，重复的自动跳过"><textarea rows={10} value={form.codes} onChange={e => setForm({ ...form, codes: e.target.value })} placeholder={'CARD-XXXX-0001\nCARD-XXXX-0002'} /></Field>
          <div className="modal-foot">
            <button className="btn" onClick={() => setForm(null)}>取消</button>
            <button className="btn primary" onClick={save} disabled={!form.offer_id || !form.codes.trim()}>导入</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
