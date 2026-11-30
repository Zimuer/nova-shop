import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { resetPassword } from '../api/client.js'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [token, setToken] = useState(params.get('token') || '')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      const res = await resetPassword({ token, password })
      if (res.error) throw new Error(res.error.message)
      navigate('/login')
    } catch (e) { setErr(e.message || '重置失败') }
    finally { setBusy(false) }
  }

  return (
    <div className="container section">
      <div className="auth-wrap">
        <div className="auth-card">
          <div className="auth-brand"><span className="brand-mark">N</span> Nova 数字商城</div>
          <h1>重置密码</h1>
          <p className="text-muted">输入重置凭据与新密码。</p>
          <form onSubmit={submit}>
            <div className="field">
              <label className="field-label">重置凭据</label>
              <input className="input" value={token} onChange={e => setToken(e.target.value)} placeholder="重置 token" required />
            </div>
            <div className="field">
              <label className="field-label">新密码</label>
              <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="至少 8 位" required minLength={8} />
            </div>
            {err && <div className="alert-error">{err}</div>}
            <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? '提交中…' : '确认重置'}</button>
          </form>
          <p className="auth-foot"><Link to="/forgot-password">← 重新获取凭据</Link> · <Link to="/login">返回登录</Link></p>
        </div>
      </div>
    </div>
  )
}
