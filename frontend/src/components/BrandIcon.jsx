/**
 * 品牌小图标（yy9 风格）：按商品分类显示对应品牌 logo。
 * 纯 SVG，无外部图片依赖，颜色贴合各品牌调性。
 */
const OPENAI_ROTATIONS = [0, 60, 120, 180, 240, 300]

function ChatGPTMark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.1">
        {OPENAI_ROTATIONS.map((a) => (
          <ellipse key={a} cx="20" cy="12.4" rx="6" ry="2.7" transform={`rotate(${a} 20 20)`} />
        ))}
      </g>
    </svg>
  )
}

function CodexMark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <line x1="20" y1="10.5" x2="20" y2="7.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="20" cy="6.4" r="1.7" fill="currentColor" />
      <rect x="9.5" y="11.5" width="21" height="17.5" rx="7" fill="none" stroke="currentColor" strokeWidth="2.1" />
      <circle cx="15.8" cy="19" r="1.9" fill="currentColor" />
      <circle cx="24.2" cy="19" r="1.9" fill="currentColor" />
      <path d="M15.5 23.4 Q20 26.6 24.5 23.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function MuseMark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 6.5 L23.2 16.8 L33.5 20 L23.2 23.2 L20 33.5 L16.8 23.2 L6.5 20 L16.8 16.8 Z" fill="currentColor" />
      <circle cx="20" cy="20" r="2.4" fill="#fff" opacity=".85" />
    </svg>
  )
}

function PartnerMark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M7.5 28 L10.8 14 L16 20 L20 10.5 L24 20 L29.2 14 L32.5 28 Z" fill="currentColor" />
      <rect x="8.5" y="29.5" width="23" height="3.2" rx="1.6" fill="currentColor" />
    </svg>
  )
}

function TestMark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M9 9 h12.5 l10 10 -12.5 12.5 -10 -10 Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="15.5" cy="15.5" r="2.2" fill="currentColor" />
    </svg>
  )
}

function DefaultMark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect x="8" y="8" width="24" height="24" rx="7" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M14 20 h12 M20 14 v12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

/** 根据商品名 / 分类 id 推断品牌图标类型。 */
function brandOf(item) {
  const text = `${item.product?.name || ''} ${item.product?.slug || ''} ${item.category?.id || ''}`.toLowerCase()
  if (text.includes('codex') || text.includes('额度')) return 'codex'
  if (text.includes('muse')) return 'muse'
  if (text.includes('代理') || text.includes('partner') || text.includes('agent')) return 'partner'
  if (text.includes('改价') || text.includes('custom') || text.includes('测试') || text.includes('test')) return 'test'
  if (text.includes('chatgpt') || text.includes('gpt') || text.includes('chatgpt')) return 'chatgpt'
  return 'default'
}

export default function BrandIcon({ item, className = '' }) {
  const brand = brandOf(item)
  const marks = {
    chatgpt: <ChatGPTMark />,
    codex: <CodexMark />,
    muse: <MuseMark />,
    partner: <PartnerMark />,
    test: <TestMark />,
    default: <DefaultMark />,
  }
  return <span className={`brand-icon brand-${brand} ${className}`}>{marks[brand]}</span>
}
