import { useEffect } from 'react'

export function Card({ title, extra, children }) {
  return (
    <section className="card">
      {(title || extra) && <div className="card-head"><h2>{title}</h2><div>{extra}</div></div>}
      <div className="card-body">{children}</div>
    </section>
  )
}

export function Modal({ title, onClose, children, width = 640 }) {
  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" style={{ maxWidth: width }}>
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}>✕</button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

export function Field({ label, children, hint }) {
  return <div className="field"><label>{label}</label>{children}{hint && <small>{hint}</small>}</div>
}

export function Pagination({ page, pages, onPage }) {
  if (pages <= 1) return null
  return (
    <div className="pagination">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)}>上一页</button>
      <span>第 {page} / {pages} 页</span>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)}>下一页</button>
    </div>
  )
}

export function Empty({ text = '暂无数据' }) {
  return <div className="empty">{text}</div>
}

export function fmtMoney(minor) {
  return '¥' + ((minor || 0) / 100).toFixed(2)
}

export function fmtDate(s) {
  if (!s) return '—'
  try { return new Date(s).toLocaleString('zh-CN') } catch { return s }
}

export const STATUS_LABEL = {
  pending_payment: '待支付', paid: '已支付', refunding: '退款中', refunded: '已退款',
  closed: '已关闭', cancelled: '已取消', pending: '待处理', processing: '处理中',
  succeeded: '已交付', failed: '失败', open: '待接单', done: '已完成',
}
