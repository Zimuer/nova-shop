import { useState } from 'react'
import { Link } from 'react-router-dom'
import { forgotPassword } from '../api/client.js'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [result, setResult] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault(); setErr(''); setResult(null); setBusy(true)
    try {
      const res = await forgotPassword({ email })
      if (res.error) throw new Error(res.error.message)
      setResult(res.data)
    } catch (e) { setErr(e.message || '提交失败') }
    finally { setBusy(false) }
  }

  return (
    <div className="container section">
      <div className="auth-wrap">
        <div className="auth-card">
          <div className="auth-brand"><span className="brand-mark">N</span> Nova 数字商城</div>
          <h1>找回密码</h1>
          <p className="text-muted">输入注册邮箱，获取重置凭据。</p>
          <form onSubmit={submit}>
            <div className="field">
              <label className="field-label">注册邮箱</label>
              <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
            </div>
            {err && <div className="alert-error">{err}</div>}
            <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? '提交中…' : '获取重置凭据'}</button>
          </form>

          {result && (
            <div className="alert alert-success mt-16 mb-0">
              <strong>重置凭据已生成（演示环境直接展示）</strong>
              <div className="code-box mt-8" style={{ fontSize: 14 }}><span>{result.reset_token}</span></div>
              <p className="small mb-0 mt-8">
                有效期 {result.expires_in ?? 1800} 秒。
                <Link to={`/reset-password?token=${encodeURIComponent(result.reset_token || '')}`}> 去重置密码 →</Link>
              </p>
            </div>
          )}
          <p className="auth-foot"><Link to="/login">← 返回登录</Link></p>
        </div>
      </div>
    </div>
  )
}
