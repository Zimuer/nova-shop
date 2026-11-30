import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Modal, Field, Empty } from '../components/Ui.jsx'
import ImageUploader from '../components/ImageUploader.jsx'

const emptyStep = () => ({ title: '', body: '', image_url: '' })

function parseSteps(v) {
  if (Array.isArray(v)) return v
  if (typeof v === 'string') {
    try { const p = JSON.parse(v); return Array.isArray(p) ? p : [] } catch { return [] }
  }
  return []
}

const emptyForm = () => ({
  id: '', slug: '', category: 'basics', title: '', summary: '',
  cover_url: '', steps: [emptyStep()], published: true, sort_order: 0,
})

export default function Tutorials() {
  const [list, setList] = useState(null)
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)

  const load = () => api.tutorials().then(r => setList(Array.isArray(r) ? r : (r.items || []))).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])

  function edit(t) {
    if (!t) { setForm(emptyForm()); return }
    const steps = parseSteps(t.steps_json)
    setForm({
      id: t.id, slug: t.slug || '', category: t.category || '', title: t.title || '',
      summary: t.summary || '', cover_url: t.cover_url || '',
      steps: steps.length ? steps.map(s => ({ title: s.title || '', body: s.body || '', image_url: s.image_url || '' })) : [emptyStep()],
      published: !!t.published, sort_order: t.sort_order ?? 0,
    })
  }

  function set(k, v) { setForm(f => ({ ...f, [k]: v })) }

  function setStep(i, k, v) {
    setForm(f => ({ ...f, steps: f.steps.map((s, idx) => idx === i ? { ...s, [k]: v } : s) }))
  }
  function addStep() { setForm(f => ({ ...f, steps: [...f.steps, emptyStep()] })) }
  function removeStep(i) { setForm(f => ({ ...f, steps: f.steps.filter((_, idx) => idx !== i) })) }

  async function save() {
    const body = {
      slug: form.slug, category: form.category, title: form.title, summary: form.summary,
      cover_url: form.cover_url,
      steps_json: form.steps.map(s => ({ title: s.title, body: s.body, image_url: s.image_url })),
      published: !!form.published, sort_order: Number(form.sort_order) || 0,
    }
    if (form.id) body.id = form.id
    setSaving(true); setErr('')
    try { await api.saveTutorial(body); setForm(null); load() }
    catch (e) { setErr(e.message) } finally { setSaving(false) }
  }

  async function del(id) {
    if (!confirm('确定删除该教程？')) return
    try { await api.deleteTutorial(id); load() } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="page-head">
        <h1>使用教程</h1>
        <button className="btn primary" onClick={() => edit(null)}>+ 新建教程</button>
      </div>
      {err && <div className="alert error">{err}</div>}
      <Card>
        {!list ? <div className="center-loading">加载中…</div> : list.length ? (
          <table className="table">
            <thead><tr>
              <th>标题</th><th>Slug</th><th>分类</th><th>步骤数</th><th>发布</th><th>排序</th><th>操作</th>
            </tr></thead>
            <tbody>
              {list.map(t => (
                <tr key={t.id}>
                  <td><strong>{t.title}</strong><br/><span className="sub">{t.summary || '—'}</span></td>
                  <td><code className="sub">{t.slug}</code></td>
                  <td>{t.category || '—'}</td>
                  <td className="sub">{parseSteps(t.steps_json).length} 步</td>
                  <td><span className={`tag ${t.published ? 'green' : 'gray'}`}>{t.published ? '已发布' : '草稿'}</span></td>
                  <td className="sub">{t.sort_order ?? 0}</td>
                  <td className="actions">
                    <button className="link" onClick={() => edit(t)}>编辑</button>
                    <button className="link danger" onClick={() => del(t.id)}>删除</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty text="暂无教程，点击右上角新建" />}
      </Card>

      {form && (
        <Modal title={form.id ? '编辑教程' : '新建教程'} onClose={() => setForm(null)} width={820}>
          <div className="form-grid">
            <Field label="标题"><input value={form.title} onChange={e => set('title', e.target.value)} /></Field>
            <Field label="Slug（URL）"><input value={form.slug} onChange={e => set('slug', e.target.value)} placeholder="quick-start" /></Field>
            <Field label="分类"><input value={form.category} onChange={e => set('category', e.target.value)} placeholder="basics" /></Field>
            <Field label="排序"><input type="number" value={form.sort_order} onChange={e => set('sort_order', +e.target.value)} /></Field>
          </div>
          <Field label="摘要"><input value={form.summary} onChange={e => set('summary', e.target.value)} /></Field>
          <Field label="封面图片"><ImageUploader value={form.cover_url} onChange={(v) => set('cover_url', v)} /></Field>

          <div className="steps-section">
            <div className="steps-head">
              <h4>教程步骤（{form.steps.length}）</h4>
              <button className="btn" onClick={addStep}>+ 添加步骤</button>
            </div>
            {form.steps.length === 0 && <div className="muted sub">暂无步骤，点击右上角添加。</div>}
            {form.steps.map((s, i) => (
              <div className="step-card" key={i}>
                <div className="step-card-head">
                  <strong>步骤 {i + 1}</strong>
                  <button className="link danger" onClick={() => removeStep(i)}>删除步骤</button>
                </div>
                <Field label="步骤标题"><input value={s.title} onChange={e => setStep(i, 'title', e.target.value)} /></Field>
                <Field label="步骤图片（可选，上传后自动生成 URL）">
                  <ImageUploader value={s.image_url} onChange={(v) => setStep(i, 'image_url', v)} hint="上传后自动保存到服务器，无需手填 /xxx 地址" />
                </Field>
                <Field label="正文"><textarea rows={2} value={s.body} onChange={e => setStep(i, 'body', e.target.value)} /></Field>
              </div>
            ))}
          </div>

          <div className="checkboxes">
            <label><input type="checkbox" checked={form.published} onChange={e => set('published', e.target.checked)} /> 已发布</label>
          </div>
          <div className="modal-foot">
            <button className="btn" onClick={() => setForm(null)}>取消</button>
            <button className="btn primary" onClick={save} disabled={saving || !form.title || !form.slug}>{saving ? '保存中…' : '保存'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
