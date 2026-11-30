import { useEffect, useState } from 'react'
import Breadcrumb from '../components/Breadcrumb.jsx'

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/** Base32 解码为字节数组（忽略空白与填充符） */
function base32Decode(input) {
  const cleaned = String(input || '').toUpperCase().replace(/=+$/, '').replace(/\s+/g, '')
  let bits = ''
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch)
    if (idx === -1) continue
    bits += idx.toString(2).padStart(5, '0')
  }
  const bytes = []
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2))
  return new Uint8Array(bytes)
}

/** 从 Base32 密钥 / otpauth:// 链接 / 完整卡密文本中提取密钥 */
function extractSecret(text) {
  const t = String(text || '').trim()
  if (/^otpauth:\/\//i.test(t)) {
    try {
      const url = new URL(t)
      const secret = url.searchParams.get('secret')
      if (secret) return { secret, source: 'otpauth 链接' }
    } catch { /* fall through */ }
  }
  const match = t.match(/\b([A-Z2-7]{16,})\b/i)
  if (match) return { secret: match[1], source: '卡密文本' }
  const direct = t.replace(/[\s=-]/g, '')
  if (/^[A-Z2-7]{8,}$/i.test(direct)) return { secret: direct, source: 'Base32 密钥' }
  return null
}

/** RFC 6238 TOTP：HMAC-SHA1，30 秒周期，6 位动态截断 */
async function generateTotp(secret) {
  const keyBytes = base32Decode(secret)
  if (!keyBytes.length) throw new Error('Base32 密钥格式无效')

  const counter = Math.floor(Date.now() / 1000 / 30)
  const buffer = new ArrayBuffer(8)
  const view = new DataView(buffer)
  view.setUint32(0, Math.floor(counter / 0x100000000), false)
  view.setUint32(4, counter >>> 0, false)

  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, new Uint8Array(buffer)))
  const offset = signature[signature.length - 1] & 0x0f
  const binary = ((signature[offset] & 0x7f) << 24)
    | ((signature[offset + 1] & 0xff) << 16)
    | ((signature[offset + 2] & 0xff) << 8)
    | (signature[offset + 3] & 0xff)
  return String(binary % 1000000).padStart(6, '0')
}

export default function TwoFactor() {
  const [input, setInput] = useState('')
  const [secret, setSecret] = useState('')
  const [source, setSource] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const remaining = 30 - (Math.floor(now / 1000) % 30)
  const period = Math.floor(now / 1000 / 30)

  // 进入新的 30 秒周期时自动刷新验证码
  useEffect(() => {
    if (!secret) return
    generateTotp(secret).then(setCode).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secret, period])

  const handleGenerate = async () => {
    setError(''); setCode(''); setSecret('')
    const parsed = extractSecret(input)
    if (!parsed) { setError('未识别到有效密钥，请粘贴 Base32 密钥、otpauth 链接或卡密文本'); return }
    setBusy(true)
    try {
      const otp = await generateTotp(parsed.secret)
      setSecret(parsed.secret)
      setSource(parsed.source)
      setCode(otp)
    } catch (e) { setError(e.message || '生成失败') }
    finally { setBusy(false) }
  }

  return (
    <>
      <div className="container page-head">
        <Breadcrumb items={[{ label: '2FA 工具' }]} />
        <h1>2FA 验证码生成器</h1>
        <p>粘贴密钥即可生成 6 位动态验证码（TOTP，30 秒周期）。</p>
      </div>

      <div className="container section-sm">
        <div className="tool-layout">
          <div className="panel panel-pad">
            <div className="panel-title"><span className="bar" />输入密钥</div>
            <div className="field">
              <label className="field-label">Base32 密钥 / otpauth:// 链接 / 完整卡密文本</label>
              <textarea
                className="textarea"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={'例如 JBSWY3DPEHPK3PXP\n或 otpauth://totp/xxx?secret=JBSWY3DPEHPK3PXP&issuer=xxx\n或 密钥：JBSWY3DPEHPK3PXP'}
              />
              <div className="field-hint">支持三种输入方式，自动识别并提取其中的 Base32 密钥。</div>
            </div>
            {error && <div className="alert alert-error">{error}</div>}
            <button className="btn btn-primary btn-lg btn-block" onClick={handleGenerate} disabled={busy || !input.trim()}>
              {busy ? '生成中…' : '生成验证码'}
            </button>
            <div className="alert alert-success small mt-16 mb-0">
              仅在当前浏览器内计算，密钥不会上传，也不会写入 localStorage。
            </div>
          </div>

          <div className="panel panel-pad">
            <div className="panel-title"><span className="bar" />验证码</div>
            {code ? (
              <div className="totp-result">
                <div className="totp-code">{code}</div>
                <div className="flex-between small muted" style={{ marginBottom: 8 }}>
                  <span>来源：{source}</span>
                  <span>{remaining} 秒后刷新</span>
                </div>
                <div className="totp-progress">
                  <div className="totp-progress-bar" style={{ width: `${(remaining / 30) * 100}%` }} />
                </div>
                <button
                  className="btn btn-outline btn-block mt-16"
                  onClick={() => navigator.clipboard?.writeText(code).catch(() => {})}
                >
                  复制验证码
                </button>
              </div>
            ) : (
              <div className="empty-state">
                <div className="big">⏱</div>
                <p>输入密钥并点击「生成验证码」</p>
              </div>
            )}
          </div>
        </div>

        <div className="panel panel-pad mt-16">
          <div className="panel-title"><span className="bar" />说明</div>
          <ul className="terms-text" style={{ paddingLeft: 20, margin: 0 }}>
            <li>采用标准 TOTP 算法（RFC 6238）：HMAC-SHA1 + 30 秒时间窗口 + 6 位动态截断。</li>
            <li>验证码与验证方的时间需保持一致，时间偏差过大会导致验证失败。</li>
            <li>所有计算都通过浏览器 Web Crypto API 在本地完成，密钥不会离开当前页面。</li>
          </ul>
        </div>
      </div>
    </>
  )
}
