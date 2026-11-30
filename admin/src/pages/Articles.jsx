import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Modal, Field, Pagination, Empty, fmtDate } from '../components/Ui.jsx'
import MarkdownEditor from '../components/MarkdownEditor.jsx'

export default function Articles() {
  const [data, setData] = useState(null)
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState('all')
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const load = () => api.articles(page, 10, category).then(setData).catch(e => setErr(e.message))
  useEffect(() => { load() }, [page, category])

  function edit(a) {
    setForm(a ? { ...a } : {
      slug: '', category: 'pay', title: '', title_en: '', summary: '',
      content_md: '# 新文章\n\n在这里写正文（Markdown）。', published: true, sort_order: 0,
    })
  }
  async function save() {
    try { await api.saveArticle(form); setForm(null); load() } catch (e) { setErr(e.message) }
  }
  async function del(id) {
    if (!confirm('确定删除该文章？')) return
    try { await api.deleteArticle(id); load() } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="page-head">
        <h1>帮助中心</h1>
        <button className="btn primary" onClick={() => edit(null)}>+ 新建文章</button>
      </div>
      {err && <div className="alert error">{err}</div>}
      <Card>
        <div className="toolbar">
          <select value={category} onChange={e => { setCategory(e.target.value); setPage(1) }}>
            <option value="all">全部分类</option>
            {[...new Set((data?.items || []).map(a => a.category))].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {!data ? <div className="center-loading">加载中…</div> : data.items?.length ? (
          <>
            <table className="table">
              <thead><tr><th>标题</th><th>Slug</th><th>分类</th><th>发布</th><th>更新时间</th><th>操作</th></tr></thead>
              <tbody>
                {data.items.map(a => (
                  <tr key={a.id}>
                    <td><strong>{a.title}</strong></td>
                    <td><code className="sub">/help/{a.slug}</code></td>
                    <td>{a.category}</td>
                    <td><span className={`tag ${a.published ? 'green' : 'gray'}`}>{a.published ? '已发布' : '草稿'}</span></td>
                    <td className="sub">{fmtDate(a.updatedAt)}</td>
                    <td className="actions">
                      <button className="link" onClick={() => edit(a)}>编辑</button>
                      <button className="link danger" onClick={() => del(a.id)}>删除</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} pages={data.pages} onPage={setPage} />
          </>
        ) : <Empty />}
      </Card>
      {form && (
        <Modal title={form.id ? '编辑文章' : '新建文章'} onClose={() => setForm(null)} width={760}>
          <div className="form-grid">
            <Field label="标题"><input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Slug（URL）"><input value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} disabled={!!form.id} /></Field>
            <Field label="分类"><input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="pay / account / delivery" /></Field>
            <Field label="排序"><input type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: +e.target.value })} /></Field>
          </div>
          <Field label="摘要"><input value={form.summary || ''} onChange={e => setForm({ ...form, summary: e.target.value })} /></Field>
          <Field label="正文（Markdown，可直接粘贴图片）">
            <MarkdownEditor value={form.content_md || ''} onChange={(v) => setForm({ ...form, content_md: v })} rows={12} />
          </Field>
          <label className="checkboxes"><input type="checkbox" checked={!!form.published} onChange={e => setForm({ ...form, published: e.target.checked })} /> 已发布</label>
          <div className="modal-foot">
            <button className="btn" onClick={() => setForm(null)}>取消</button>
            <button className="btn primary" onClick={save} disabled={!form.title || !form.slug}>保存</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
