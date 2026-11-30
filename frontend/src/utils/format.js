/**
 * 金额与状态格式化工具
 * 核心原则：金额以整数分存储，展示时才换算，全程避免浮点误差。
 */

/** 整数分 → 元字符串，如 19900 → "199.00" */
export function minorToYuan(minor) {
  if (minor == null) return '—'
  const n = Number(minor)
  return (n / 100).toFixed(2)
}

/** 带 ¥ 前缀的价格 */
export function formatPrice(minor) {
  return `¥${minorToYuan(minor)}`
}

/** USDT 金额（同样是整数分语义，但展示为单位数量） */
export function formatUsdt(minor) {
  return `${minorToYuan(minor)} USDT`
}

/** 根据支付方式选择格式化函数 */
export function formatByMethod(minor, method) {
  if (!method) return formatPrice(minor)
  return method.startsWith('usdt') ? formatUsdt(minor) : formatPrice(minor)
}

/** 前台只展示人民币渠道：支付宝 / 微信。methodLabels 保留完整映射，但 UI 不展示 USDT。 */
export function isVisibleMethod(method) {
  return method === 'alipay' || method === 'wechat'
}

/** 过滤掉 USDT 等前台不展示的支付方式 */
export function visiblePaymentOptions(options = []) {
  return options.filter((p) => isVisibleMethod(p.method))
}

/** 支付方式的中文名 */
export const methodLabels = {
  alipay: '支付宝',
  wechat: '微信支付',
  usdt_trc20: 'USDT · TRC20',
  usdt_bep20: 'USDT · BEP20',
  usdt_polygon: 'USDT · Polygon',
}

/** 交付模式 → 展示文案 */
export const deliveryLabels = {
  stock: '自动 · 卡密发放',
  voucher: '自动 · 链接发放',
  activation: '自动 · 账号开通',
  manual: '人工 · 30 分钟内',
}

/** 订单状态（订单域） */
export const orderStatusLabels = {
  created: '已创建',
  pending_payment: '待支付',
  paid: '已支付',
  refunding: '退款中',
  refunded: '已退款',
  closed: '已关闭',
  cancelled: '已取消',
}

/** 交付状态（交付域，与订单状态独立） */
export const deliveryStatusLabels = {
  pending: '等待处理',
  processing: '处理中',
  succeeded: '已交付',
  failed: '交付失败',
}

/** 格式化时间 */
export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 倒计时：返回 "mm:ss" */
export function formatCountdown(ms) {
  if (ms <= 0) return '00:00'
  const total = Math.floor(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
