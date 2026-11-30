import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Modal, Field, Empty } from '../components/Ui.jsx'

export default function Categories() {
  const [list, setList] = useState(null)
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const load = () => api.categories().then(setList).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])

  async function save() {
    try { await api.saveCategory(form); setForm(null); load() } catch (e) { setErr(e.message) }
  }
  async function del(id) {
    if (!confirm('确定删除该分类？分类下有商品时无法删除。')) return
    try { await api.deleteCategory(id); load() } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="page-head"><h1>分类管理</h1><button className="btn primary" onClick={() => setForm({ id: '', name: '', name_en: '', description: '', sort_order: 0 })}>+ 新建分类</button></div>
      {err && <div className="alert error">{err}</div>}
      <Card>
        {!list ? <div className="center-loading">加载中…</div> : list.length ? (
          <table className="table">
            <thead><tr><th>ID</th><th>名称</th><th>英文名</th><th>排序</th><th>描述</th><th>操作</th></tr></thead>
            <tbody>
              {list.map(c => (
                <tr key={c.id}>
                  <td><code>{c.id}</code></td><td>{c.name}</td><td>{c.nameEn || '—'}</td><td>{c.sortOrder}</td>
                  <td className="sub">{c.description || '—'}</td>
                  <td className="actions">
                    <button className="link" onClick={() => setForm({ id: c.id, name: c.name, name_en: c.nameEn || '', description: c.description || '', sort_order: c.sortOrder })}>编辑</button>
                    <button className="link danger" onClick={() => del(c.id)}>删除</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty />}
      </Card>
      {form && (
        <Modal title={list?.some(c => c.id === form.id) ? '编辑分类' : '新建分类'} onClose={() => setForm(null)}>
          <Field label="ID（英文，唯一）"><input value={form.id} onChange={e => setForm({ ...form, id: e.target.value })} disabled={list?.some(c => c.id === form.id)} /></Field>
          <Field label="名称"><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="英文名"><input value={form.name_en} onChange={e => setForm({ ...form, name_en: e.target.value })} /></Field>
          <Field label="排序"><input type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: +e.target.value })} /></Field>
          <Field label="描述"><textarea rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="modal-foot">
            <button className="btn" onClick={() => setForm(null)}>取消</button>
            <button className="btn primary" onClick={save} disabled={!form.id || !form.name}>保存</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
