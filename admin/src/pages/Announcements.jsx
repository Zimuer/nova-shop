import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Modal, Field, Empty, fmtDate } from '../components/Ui.jsx'
import MarkdownEditor from '../components/MarkdownEditor.jsx'

const emptyForm = () => ({ id: '', title: '', content: '', pinned: false, published: true })

export default function Announcements() {
  const [list, setList] = useState(null)
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)

  const load = () => api.announcements().then(r => setList(Array.isArray(r) ? r : (r.items || []))).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])

  function edit(a) {
    if (!a) { setForm(emptyForm()); return }
    setForm({
      id: a.id, title: a.title || '', content: a.content || '',
      pinned: !!a.pinned, published: !!a.published,
    })
  }

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  async function save() {
    const body = {
      title: form.title, content: form.content,
      pinned: !!form.pinned, published: !!form.published,
    }
    if (form.id) body.id = form.id
    setSaving(true); setErr('')
    try { await api.saveAnnouncement(body); setForm(null); load() }
    catch (e) { setErr(e.message) } finally { setSaving(false) }
  }

  async function del(id) {
    if (!confirm('确定删除该公告？')) return
    try { await api.deleteAnnouncement(id); load() } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="page-head">
        <h1>平台公告</h1>
        <button className="btn primary" onClick={() => edit(null)}>+ 新建公告</button>
      </div>
      {err && <div className="alert error">{err}</div>}
      <Card>
        {!list ? <div className="center-loading">加载中…</div> : list.length ? (
          <table className="table">
            <thead><tr>
              <th>标题</th><th>置顶</th><th>状态</th><th>发布时间</th><th>操作</th>
            </tr></thead>
            <tbody>
              {list.map(a => (
                <tr key={a.id}>
                  <td><strong>{a.title}</strong><br/><span className="sub">{a.content ? String(a.content).slice(0, 60) : '—'}</span></td>
                  <td>{a.pinned ? <span className="tag orange">置顶</span> : <span className="sub">—</span>}</td>
                  <td><span className={`tag ${a.published ? 'green' : 'gray'}`}>{a.published ? '已发布' : '草稿'}</span></td>
                  <td className="sub">{fmtDate(a.published_at)}</td>
                  <td className="actions">
                    <button className="link" onClick={() => edit(a)}>编辑</button>
                    <button className="link danger" onClick={() => del(a.id)}>删除</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty text="暂无公告，点击右上角新建" />}
      </Card>

      {form && (
        <Modal title={form.id ? '编辑公告' : '新建公告'} onClose={() => setForm(null)} width={720}>
          <Field label="标题"><input value={form.title} onChange={e => set('title', e.target.value)} /></Field>
          <Field label="正文（Markdown，可直接粘贴图片）">
            <MarkdownEditor value={form.content} onChange={(v) => set('content', v)} rows={11} />
          </Field>
          <div className="checkboxes">
            <label><input type="checkbox" checked={form.pinned} onChange={e => set('pinned', e.target.checked)} /> 置顶</label>
            <label><input type="checkbox" checked={form.published} onChange={e => set('published', e.target.checked)} /> 发布</label>
          </div>
          <div className="modal-foot">
            <button className="btn" onClick={() => setForm(null)}>取消</button>
            <button className="btn primary" onClick={save} disabled={saving || !form.title}>{saving ? '保存中…' : '保存'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
