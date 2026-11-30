import { useRef, useState } from 'react'
import { api } from '../api/client.js'
import { renderMarkdown } from '../utils/markdown.js'

const TOOLS = [
  { label: 'B', title: '加粗', before: '**', after: '**', sample: '加粗文字', cls: 'md-b' },
  { label: 'I', title: '斜体', before: '*', after: '*', sample: '斜体文字', cls: 'md-i' },
  { label: 'H2', title: '二级标题', line: '## ', sample: '小标题' },
  { label: 'H3', title: '三级标题', line: '### ', sample: '小标题' },
  { label: '≡', title: '无序列表', line: '- ', sample: '列表项' },
  { label: '1.', title: '有序列表', line: '1. ', sample: '列表项' },
  { label: '❝', title: '引用', line: '> ', sample: '引用内容' },
  { label: '🔗', title: '链接', before: '[', after: '](https://)', sample: '链接文字' },
  { label: '▤', title: '代码块', before: '\n```\n', after: '\n```\n', sample: '代码内容' },
]

/** Markdown 编辑器：工具栏 + 实时预览 + 粘贴/拖拽图片自动上传。 */
export default function MarkdownEditor({ value = '', onChange, rows = 12, placeholder = '输入正文，支持 Markdown…' }) {
  const ref = useRef(null)
  const fileRef = useRef(null)
  const [tab, setTab] = useState('write')
  const [busy, setBusy] = useState(false)
  const [tip, setTip] = useState('')

  function insertText(before, after = '', sample = '') {
    const el = ref.current
    const start = el ? el.selectionStart : value.length
    const end = el ? el.selectionEnd : value.length
    const selected = value.slice(start, end) || sample
    const next = value.slice(0, start) + before + selected + after + value.slice(end)
    onChange(next)
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      el.setSelectionRange(start + before.length, start + before.length + selected.length)
    })
  }

  function applyTool(t) {
    if (t.line) {
      const el = ref.current
      const pos = el ? el.selectionStart : value.length
      const lineStart = value.lastIndexOf('\n', Math.max(0, pos - 1)) + 1
      const selected = value.slice(lineStart, el ? el.selectionEnd : pos) || t.sample
      const next = value.slice(0, lineStart) + t.line + selected + value.slice(el ? el.selectionEnd : pos)
      onChange(next)
      requestAnimationFrame(() => {
        if (!el) return
        el.focus()
        el.setSelectionRange(lineStart + t.line.length, lineStart + t.line.length + selected.length)
      })
    } else {
      insertText(t.before, t.after, t.sample)
    }
  }

  async function uploadAndInsert(files) {
    const images = Array.from(files || []).filter((f) => f.type.startsWith('image/'))
    if (!images.length) return
    setBusy(true); setTip('')
    try {
      for (const f of images) {
        const r = await api.uploadImage(f)
        const name = f.name.replace(/[\[\]\n]/g, '')
        insertText(`\n![${name}](${r.url})\n`)
      }
      setTab('write')
    } catch (e) {
      setTip('图片上传失败：' + e.message)
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function onPaste(e) {
    const files = Array.from(e.clipboardData?.items || [])
      .filter((i) => i.type.startsWith('image/'))
      .map((i) => i.getAsFile()).filter(Boolean)
    if (files.length) { e.preventDefault(); uploadAndInsert(files) }
  }

  function onDrop(e) {
    const files = Array.from(e.dataTransfer?.files || []).filter((f) => f.type.startsWith('image/'))
    if (files.length) { e.preventDefault(); uploadAndInsert(files) }
  }

  return (
    <div className="md-editor">
      <div className="md-toolbar">
        {TOOLS.map((t, i) => (
          <button type="button" key={i} className={`md-tool ${t.cls || ''}`} title={t.title}
            onClick={() => applyTool(t)}>{t.label}</button>
        ))}
        <span className="md-tool-sep" />
        <button type="button" className="md-tool" title="上传图片" onClick={() => fileRef.current?.click()}>🖼 图片</button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden
          onChange={(e) => uploadAndInsert(e.target.files)} />
        <div className="md-tabs">
          <button type="button" className={tab === 'write' ? 'active' : ''} onClick={() => setTab('write')}>编辑</button>
          <button type="button" className={tab === 'preview' ? 'active' : ''} onClick={() => setTab('preview')}>预览</button>
        </div>
      </div>
      {busy && <div className="md-tip">正在上传图片…</div>}
      {tip && <div className="md-tip error">{tip}</div>}
      {tab === 'write' ? (
        <textarea ref={ref} className="md-textarea" rows={rows} value={value}
          onChange={(e) => onChange(e.target.value)} onPaste={onPaste} onDrop={onDrop}
          placeholder={placeholder + '（可直接 Ctrl+V 粘贴截图）'} />
      ) : (
        <div className="md-preview markdown-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(value) || '<p class="muted">暂无内容</p>' }} />
      )}
      <div className="md-hint">支持 Markdown 语法；直接粘贴或拖拽截图会自动上传到服务器并插入图片链接。</div>
    </div>
  )
}
