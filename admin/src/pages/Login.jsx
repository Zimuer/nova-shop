import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login, captcha, setToken } from '../api/client.js'

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('admin@nova.shop')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [captchaData, setCaptchaData] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadCaptcha() {
    try { setCaptchaData(await captcha()); setCode('') } catch (e) { setErr(e.message) }
  }
  useEffect(() => { loadCaptcha() }, [])

  async function submit(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      const data = await login(email, password, captchaData?.captcha_id, code)
      if (data.user?.role !== 'ADMIN') throw new Error('该账号不是管理员')
      setToken(data.access_token)
      navigate('/', { replace: true })
    } catch (e) {
      setErr(e.message)
      loadCaptcha()
    } finally { setBusy(false) }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand"><span className="brand-mark">N</span> Nova 管理后台</div>
        <h1>管理员登录</h1>
        <p className="muted">请使用管理员账号登录</p>
        <label>邮箱</label>
        <input value={email} onChange={e => setEmail(e.target.value)} type="email" required autoFocus />
        <label>密码</label>
        <input value={password} onChange={e => setPassword(e.target.value)} type="password" required />
        <label>验证码</label>
        <div className="captcha-row">
          <input value={code} onChange={e => setCode(e.target.value)} placeholder="请输入验证码" required />
          <button type="button" className="captcha-img" onClick={loadCaptcha} title="点击刷新验证码"
            dangerouslySetInnerHTML={{ __html: captchaData?.svg || '' }} />
        </div>
        {err && <div className="alert error">{err}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? '登录中…' : '登录'}</button>
        <p className="hint">管理账号由系统管理员提供，如需修改请联系部署人员。</p>
      </form>
    </div>
  )
}
