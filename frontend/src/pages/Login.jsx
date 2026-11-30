import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { login, register, getCaptcha } from '../api/client.js'

export default function Login() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = params.get('redirect') || '/account'

  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [captcha, setCaptcha] = useState(null)
  const [captchaCode, setCaptchaCode] = useState('')
  const [remember, setRemember] = useState(true)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const loadCaptcha = () => {
    setCaptchaCode('')
    getCaptcha().then((r) => { if (r.data) setCaptcha(r.data) }).catch(() => {})
  }

  useEffect(() => { loadCaptcha() }, [mode])

  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      const common = {
        email, password,
        captchaId: captcha?.captcha_id,
        captchaCode,
      }
      const res = mode === 'login'
        ? await login({ ...common, remember })
        : await register({ ...common, displayName })
      if (res.error) throw new Error(res.error.message)
      navigate(redirect)
    } catch (e) {
      setErr(e.message || '操作失败')
      loadCaptcha()
    } finally { setBusy(false) }
  }

  return (
    <div className="container section-sm">
      <div className="auth-split">
        <section className="auth-form">
          <div className="auth-eyebrow">SIGN IN · 会员</div>
          <h1>{mode === 'login' ? '欢迎回来' : '创建账号'}</h1>
          <p className="auth-lead">
            {mode === 'login'
              ? '登录后可以把订单归到一个账号下，换设备也能看到。不登录也能买，订单凭链接就能查。'
              : '注册后订单自动归集，还可领取新人券。邮箱由你自己填写，不需要第三方账号。'}
          </p>

          <div className="auth-tabs">
            <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setErr('') }}>登录</button>
            <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setErr('') }}>注册</button>
            <Link to="/forgot-password">找回密码</Link>
          </div>

          <div className="auth-divider"><span>或使用邮箱</span></div>

          <form onSubmit={submit}>
            {mode === 'register' && (
              <div className="field">
                <label className="field-label">昵称（可选）</label>
                <input className="input" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="你的称呼" />
              </div>
            )}
            <div className="field">
              <label className="field-label">邮箱</label>
              <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
            </div>
            <div className="field">
              <div className="flex-between">
                <label className="field-label">密码</label>
                {mode === 'login' && <Link to="/forgot-password" className="small">忘记密码？</Link>}
              </div>
              <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder={mode === 'register' ? '至少 8 位' : '请输入密码'} required minLength={mode === 'register' ? 8 : undefined} />
            </div>
            <div className="field">
              <label className="field-label">验证码</label>
              <div className="captcha-row">
                <input className="input" value={captchaCode} onChange={e => setCaptchaCode(e.target.value)} placeholder="输入右侧字符" required />
                <button type="button" className="captcha-box" onClick={loadCaptcha} title="点击刷新验证码"
                  dangerouslySetInnerHTML={{ __html: captcha?.svg || '<span style="font-size:12px;color:#8b95a7">加载中…</span>' }} />
              </div>
            </div>
            {mode === 'login' && (
              <label className="remember-row">
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
                <span>记住我（不勾选则关闭浏览器后需重新登录）</span>
              </label>
            )}
            {err && <div className="alert-error">{err}</div>}
            <button className="btn btn-primary btn-block btn-lg" disabled={busy || !captcha}>
              {busy ? '请稍候…' : mode === 'login' ? '登录 →' : '注册并登录 →'}
            </button>
          </form>

          <Link to="/query" className="auth-alt">不登录，直接查单 →</Link>
          <p className="auth-foot">仅用于购买与订单管理，不会向第三方分享你的邮箱。<Link to="/help/privacy">隐私说明</Link></p>
        </section>

        <aside className="auth-promo">
          <div className="promo-card">
            <div className="promo-brand">Nova<span>®</span></div>
            <div className="promo-kicker">MEMBER PASS · EVERY ORDER, ONE PLACE</div>
            <h2>订单归一处，<br />换设备也不丢。</h2>
            <ul>
              <li>账号下汇总全部订单</li>
              <li>支付与交付状态实时更新</li>
              <li>新用户注册自动发放新人券</li>
            </ul>
            <div className="promo-foot">NOVA DIGITAL · 2026</div>
          </div>
          <p className="promo-note">不需要账号也能下单。账号只是把订单收在一起，方便找回与售后。</p>
        </aside>
      </div>
    </div>
  )
}
