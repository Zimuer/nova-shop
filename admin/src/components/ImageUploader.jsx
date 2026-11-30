import { useRef, useState } from 'react'
import { api } from '../api/client.js'

/** 图片上传控件：点击/拖拽上传 → 自动存服务器 → 回填可直接使用 URL。 */
export default function ImageUploader({ value = '', onChange, hint = 'JPG / PNG / GIF / WEBP / SVG，最大 8MB' }) {
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [drag, setDrag] = useState(false)

  async function upload(file) {
    if (!file) return
    if (!file.type.startsWith('image/')) { setErr('请选择图片文件'); return }
    if (file.size > 8 * 1024 * 1024) { setErr('图片不能超过 8MB'); return }
    setBusy(true); setErr('')
    try {
      const r = await api.uploadImage(file)
      onChange(r.url)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function onDrop(e) {
    e.preventDefault(); setDrag(false)
    upload(e.dataTransfer?.files?.[0])
  }

  return (
    <div className="img-uploader">
      {value ? (
        <div className="img-preview-card">
          <div className="img-thumb">
            <img src={value} alt="图片预览" onError={(e) => { e.currentTarget.style.opacity = '.3' }} />
            <div className="img-thumb-actions">
              <button type="button" className="img-action" onClick={() => fileRef.current?.click()}>更换</button>
              <button type="button" className="img-action danger" onClick={() => onChange('')}>移除</button>
            </div>
          </div>
          <div className="img-meta">
            <div className="img-meta-title">图片已就绪</div>
          </div>
        </div>
      ) : (
        <div className={`img-drop ${drag ? 'dragging' : ''}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)} onDrop={onDrop}>
          <div className="img-drop-icon">＋</div>
          <div>{busy ? '正在上传…' : '点击上传图片'}</div>
          <small>或拖拽图片到这里</small>
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" hidden
        onChange={(e) => upload(e.target.files?.[0])} />
      {err && <div className="md-tip error">{err}</div>}
      {hint && <div className="img-hint">{hint}</div>}
    </div>
  )
}
