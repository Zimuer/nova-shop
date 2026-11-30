/**
 * API 抽象层
 * ------------------------------------------------------------------
 * 目前用内存 mock 模拟后端，响应形态严格对齐参考文档的统一信封：
 *   成功 { data, request_id }
 *   失败 { error: { code, message }, request_id }
 *
 * 后端选型落地后，只需把下面各函数体换成 fetch 调用，
 * 页面组件无需任何改动。所有函数返回 Promise，模拟真实网络延迟。
 */

import { categories, items, nextCursor, requestId } from '../data/offers.js'
import { articles, articleCategories } from '../data/articles.js'
import * as realApi from './client.http.js'

/**
 * ★ 前后端切换开关 ★
 *   false = 用内存 mock（默认，零后端依赖，便于纯前端预览）
 *   true  = 连真实 Spring Boot 后端（地址由 VITE_API_BASE 环境变量决定，默认 http://127.0.0.1:8080）
 * 切换只需改这一处，所有页面组件零改动。
 */
export const USE_REAL_API = true

// 真实模式：把每个导出函数委托给 client.http.js（保持函数签名一致）
const delegate = (name) => (...args) => realApi[name](...args)

// 认证与用户中心（真实模式委托；mock 模式提供本地可用实现）
export const getUserToken = () => realApi.getUserToken()
export const setUserToken = (t, remember) => realApi.setUserToken(t, remember)
export const clearUserToken = () => realApi.clearUserToken()
export async function register(args) {
  if (USE_REAL_API) return delegate('register')(args)
  await delay(); return fail('UNSUPPORTED', '演示模式暂不支持注册')
}
export async function login(args) {
  if (USE_REAL_API) return delegate('login')(args)
  await delay(); return fail('UNSUPPORTED', '演示模式暂不支持登录')
}
export async function logout() {
  if (USE_REAL_API) return delegate('logout')()
  clearUserToken()
}
export async function getMe() {
  if (USE_REAL_API) return delegate('getMe')()
  await delay(); return fail('UNSUPPORTED', '演示模式暂不支持')
}
export async function getCaptcha() {
  if (USE_REAL_API) return delegate('getCaptcha')()
  await delay()
  return ok({
    captcha_id: 'mock_captcha',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="38"><rect width="110" height="38" fill="#eef2ff"/><text x="12" y="27" font-size="20" font-family="monospace" font-weight="700" fill="#4f46e5">N0VA</text></svg>',
  })
}
export async function forgotPassword(args) {
  if (USE_REAL_API) return delegate('forgotPassword')(args)
  await delay(); return ok({ reset_token: 'mock-reset-token', expires_in: 1800 })
}
export async function resetPassword(args) {
  if (USE_REAL_API) return delegate('resetPassword')(args)
  await delay(); return ok({ success: true })
}
export async function getMyOrders(args) {
  if (USE_REAL_API) return delegate('getMyOrders')(args)
  await delay(); return ok({ items: readOrdersLocally(), total: 0, page: 1, pages: 1 })
}
export async function getPaymentConfig() {
  if (USE_REAL_API) return delegate('getPaymentConfig')()
  await delay(); return ok({ methods: { alipay: '支付宝', wechat: '微信支付', usdt_trc20: 'USDT (TRC20)' } })
}
export async function getDemoQr(orderNo, amount) {
  if (USE_REAL_API) return delegate('getDemoQr')(orderNo, amount)
  await delay(); return ok({ demo: true, order_no: orderNo, qr_data_uri: null })
}

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms))

const newRequestId = () =>
  'req_' + Math.random().toString(16).slice(2, 18).padEnd(16, '0').slice(0, 16)

const ok = (data, rid = newRequestId()) => ({ data, request_id: rid })

const fail = (code, message, rid = newRequestId()) => ({
  error: { code, message },
  request_id: rid,
})

// ---------------------------------------------------------------------------
// 商品 / 报价
// ---------------------------------------------------------------------------

/** GET /api/v1/offers —— 商品列表 + 分类 + 支付方式报价 */
export async function getOffers({ category, cursor = null, limit = 20 } = {}) {
  if (USE_REAL_API) return delegate('getOffers')({ category, cursor, limit })
  await delay()
  let filtered = items
  if (category && category !== 'all') {
    filtered = filtered.filter((it) => it.category.id === category)
  }
  const start = cursor ? Number(cursor) : 0
  const slice = filtered.slice(start, start + limit)
  const next = start + limit < filtered.length ? String(start + limit) : null
  const withCounts = categories.map((c) => ({
    ...c,
    count: items.filter((it) => it.category.id === c.id).length,
  }))
  return ok({ categories: withCounts, items: slice, next_cursor: next }, requestId)
}

/** GET /api/v1/offers/:slug —— 商品详情（按 slug 或 offer id 查找） */
export async function getOffer(slug) {
  if (USE_REAL_API) return delegate('getOffer')(slug)
  await delay(160)
  const found = items.find((it) => it.plan.slug === slug || it.id === slug)
  if (!found) return fail('NOT_FOUND', `商品不存在：${slug}`)
  return ok({ item: found })
}

/** GET /api/v1/categories —— 分类列表 */
export async function getCategories() {
  if (USE_REAL_API) return delegate('getCategories')()
  await delay(120)
  return ok({ categories })
}

// ---------------------------------------------------------------------------
// 帮助中心
// ---------------------------------------------------------------------------

/** GET /api/v1/articles */
export async function getArticles({ category } = {}) {
  if (USE_REAL_API) return delegate('getArticles')({ category })
  await delay(150)
  const list = category && category !== 'all'
    ? articles.filter((a) => a.category === category)
    : articles
  return ok({ categories: articleCategories, items: list })
}

/** GET /api/v1/articles/:slug */
export async function getArticle(slug) {
  if (USE_REAL_API) return delegate('getArticle')(slug)
  await delay(150)
  const found = articles.find((a) => a.slug === slug)
  if (!found) return fail('NOT_FOUND', `文档不存在：${slug}`)
  return ok({ article: found })
}

// ---------------------------------------------------------------------------
// 订单
// ---------------------------------------------------------------------------

/**
 * POST /api/v1/orders —— 创建订单
 * 演示文档 §4.4 的 offer_version 校验与 §5.5 的订单快照：
 *  - 前端把看到的 offer_version 一并提交
 *  - 服务端比对当前版本，不一致返回 PRICE_CHANGED
 *  - 创建成功时把商品/价格快照写进订单
 */
export async function createOrder({ offerId, method, email, offerVersion, quantity = 1, variantId, couponCode }) {
  if (USE_REAL_API) return delegate('createOrder')({ offerId, method, email, offerVersion, quantity, variantId, couponCode })
  await delay(420)

  const item = items.find((it) => it.id === offerId)
  if (!item) return fail('NOT_FOUND', `商品不存在：${offerId}`)
  if (!item.orderable) {
    return fail('NOT_ORDERABLE', item.unavailable_reason || '该商品暂时不可下单')
  }

  const option = item.payment_options.find((p) => p.method === method)
  if (!option) return fail('INVALID_METHOD', `不支持的支付方式：${method}`)
  if (!option.orderable) return fail('METHOD_UNAVAILABLE', '该支付渠道暂时维护中')

  if (typeof offerVersion === 'number' && offerVersion !== item.offer_version) {
    return fail('PRICE_CHANGED', '价格已变动，请刷新页面后重试')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) {
    return fail('INVALID_EMAIL', '请填写有效的联系邮箱')
  }

  const orderNo = 'NV' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase()
  const accessToken = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
  const totalMinor = option.price_minor * quantity

  // 订单快照：商品改价/改名不影响历史订单
  const snapshot = {
    offer_id: item.id,
    product: { ...item.product },
    plan: { ...item.plan },
    category: { ...item.category },
    delivery_mode: item.delivery_mode,
    delivery_method: item.delivery_method,
    flow: item.flow,
    method,
    unit_price_minor: option.price_minor,
    offer_version: option.offer_version,
    quantity,
    total_amount_minor: totalMinor,
    currency: 'CNY',
  }

  const payment = method.startsWith('usdt')
    ? {
        method,
        network: method === 'usdt_trc20' ? 'TRC20' : 'BEP20',
        address: method === 'usdt_trc20' ? 'TQ7xKZ9vN2mP4rL8sW1yH3uE5dA6bC9fG' : '0x8A2f91Cd4E7b6035aB1d9E2fC4a7B8e6D5c3019F',
        amount: (totalMinor / 100).toFixed(2),
        expire_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      }
    : {
        method,
        qr_code_url: null, // 演示环境用占位图形，真实后端由支付 SDK 生成
        expire_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      }

  const order = {
    order_no: orderNo,
    access_token: accessToken,
    email,
    snapshot,
    order_status: 'pending_payment',
    delivery_status: 'pending',
    payment,
    created_at: new Date().toISOString(),
    paid_at: null,
    delivery_payload: null,
  }

  saveOrderLocally(order)
  return ok(order)
}

/** GET /api/v1/orders/:no —— 查询订单（凭 access_token） */
export async function getOrder(orderNo, token) {
  if (USE_REAL_API) return delegate('getOrder')(orderNo, token)
  await delay(180)
  const order = readOrdersLocally().find((o) => o.order_no === orderNo)
  if (!order) return fail('NOT_FOUND', '订单不存在或已过期')
  if (token && order.access_token !== token) {
    return fail('FORBIDDEN', '访问凭据无效')
  }
  return ok(order)
}

/** POST /api/v1/orders/:no/pay —— 演示用：模拟支付回调（真实环境由支付网关异步回调触发） */
export async function simulatePayment(orderNo) {
  if (USE_REAL_API) return delegate('simulatePayment')(orderNo)
  await delay(600)
  const orders = readOrdersLocally()
  const idx = orders.findIndex((o) => o.order_no === orderNo)
  if (idx === -1) return fail('NOT_FOUND', '订单不存在')
  orders[idx].order_status = 'paid'
  orders[idx].paid_at = new Date().toISOString()
  orders[idx].delivery_status = 'processing'
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders))
  return ok(orders[idx])
}

/** POST /api/v1/orders/:no/deliver —— 提交激活信息 / 领取卡密 / 补充人工需求 */
export async function submitDelivery(orderNo, payload = {}) {
  if (USE_REAL_API) return delegate('submitDelivery')(orderNo, payload)
  await delay(500)
  const orders = readOrdersLocally()
  const idx = orders.findIndex((o) => o.order_no === orderNo)
  if (idx === -1) return fail('NOT_FOUND', '订单不存在')

  const mode = orders[idx].snapshot.delivery_mode
  if (mode === 'stock') {
    // 演示：从卡密池取一条（真实后端需行级锁 / Redis 原子扣减）
    const code = 'NOVA-PRO-' + Math.random().toString(36).slice(2, 6).toUpperCase()
      + '-' + Math.random().toString(36).slice(2, 6).toUpperCase()
      + '-' + Math.random().toString(36).slice(2, 6).toUpperCase()
    orders[idx].delivery_payload = { type: 'redeem_code', code }
  } else if (mode === 'voucher') {
    orders[idx].delivery_payload = {
      type: 'download_link',
      url: '/demo-downloads/nova-prompt-bundle.zip',
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    }
  } else if (mode === 'activation') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.account || '')) {
      return fail('INVALID_ACCOUNT', '请填写有效的账号注册邮箱')
    }
    orders[idx].delivery_payload = { type: 'activation', account: payload.account, status: 'succeeded' }
  } else if (mode === 'manual') {
    if (!payload.contact || !payload.requirement) {
      return fail('INVALID_TICKET', '请填写联系方式与需求描述')
    }
    orders[idx].delivery_payload = { type: 'ticket', ...payload, status: 'processing' }
  }

  orders[idx].delivery_status = mode === 'manual' ? 'processing' : 'succeeded'
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders))
  return ok(orders[idx])
}

// ---------------------------------------------------------------------------
// 本地订单存储（对应文档 §5.2 的 localStorage 找回机制）
// ---------------------------------------------------------------------------

export const STORAGE_KEY = 'nova_orders'

export function saveOrderLocally(order) {
  if (USE_REAL_API) return realApi.saveOrderLocally(order)
  const orders = readOrdersLocally()
  orders.unshift({
    ...order,
    _created_at: order.created_at,
  })
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders.slice(0, 20)))
}

export function readOrdersLocally() {
  if (USE_REAL_API) return realApi.readOrdersLocally()
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

export function getPendingOrders() {
  if (USE_REAL_API) return realApi.getPendingOrders()
  return readOrdersLocally().filter((o) => o.order_status !== 'paid')
}

export function removeOrderLocally(orderNo) {
  if (USE_REAL_API) return realApi.removeOrderLocally(orderNo)
  const orders = readOrdersLocally().filter((o) => o.order_no !== orderNo)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders))
}

// ---------------------------------------------------------------------------
// 优惠券
// ---------------------------------------------------------------------------
const mockCoupons = [
  { code: 'NOVA10', title: '新客立减 10 元', amount_minor: 1000, min_spend_minor: 5000, expires_at: '2027-12-31T00:00:00Z', status: 'active' },
  { code: 'SAVE20', title: '满 199 减 20', amount_minor: 2000, min_spend_minor: 19900, expires_at: '2027-12-31T00:00:00Z', status: 'active' },
]

export async function getMyCoupons() {
  if (USE_REAL_API) return delegate('getMyCoupons')()
  await delay(); return ok({ items: mockCoupons })
}
export async function validateCoupon({ code, amountMinor }) {
  if (USE_REAL_API) return delegate('validateCoupon')({ code, amountMinor })
  await delay()
  const c = mockCoupons.find((x) => x.code === code && x.status === 'active')
  if (!c) return ok({ valid: false, code, discount_minor: 0, message: '券码无效或已过期' })
  if (amountMinor < c.min_spend_minor) return ok({ valid: false, code, discount_minor: 0, message: `满 ${minor(c.min_spend_minor)} 元可用` })
  return ok({ valid: true, code, discount_minor: c.amount_minor, message: '可用' })
}

// ---------------------------------------------------------------------------
// 教程图文
// ---------------------------------------------------------------------------
const mockTutorials = {
  categories: [
    { id: 'start', name: '新手入门' },
    { id: 'delivery', name: '自助交付' },
    { id: 'security', name: '账号安全' },
  ],
  items: [
    {
      id: 't1', slug: 'first-order', category: 'start', title: '三分钟完成第一笔订单',
      summary: '从选商品到拿到交付物，跟着图示走一遍。',
      cover_url: '/tutorials/step-1.svg', sort_order: 1,
      steps: [
        { title: '挑选商品', body: '在商品列表找到需要的商品，进入详情页查看规格与售后条款。', image_url: '/tutorials/step-1.svg' },
        { title: '填写邮箱', body: '点击立即购买，选择支付方式并填写联系邮箱。', image_url: '/tutorials/step-2.svg' },
        { title: '完成支付', body: '按订单页提示扫码付款，支付成功与交付完成是两个独立状态。', image_url: '/tutorials/step-3.svg' },
        { title: '查看交付', body: '回到订单页查看交付结果，卡密或下载链接会展示在这里。', image_url: '/tutorials/step-4.svg' },
      ],
    },
    {
      id: 't2', slug: 'redeem-code', category: 'delivery', title: '如何兑换激活码',
      summary: '卡密类商品的兑换步骤与常见问题。',
      cover_url: '/tutorials/step-2.svg', sort_order: 2,
      steps: [
        { title: '复制激活码', body: '在订单页复制已发放的激活码。', image_url: '/tutorials/step-1.svg' },
        { title: '打开设置', body: '打开客户端，进入「设置 → 兑换激活码」。', image_url: '/tutorials/step-2.svg' },
        { title: '粘贴兑换', body: '粘贴激活码并确认，授权立即生效。', image_url: '/tutorials/step-4.svg' },
      ],
    },
    {
      id: 't3', slug: 'find-order', category: 'start', title: '找回我的订单',
      summary: '邮箱链接、本地缓存与客服找回三种方式。',
      cover_url: '/tutorials/step-3.svg', sort_order: 3,
      steps: [
        { title: '邮箱查找', body: '在邮箱搜索订单号或「Nova」，打开订单链接邮件。', image_url: '/tutorials/step-1.svg' },
        { title: '在线查单', body: '打开本站「查订单」页面，输入下单邮箱查询。', image_url: '/tutorials/step-3.svg' },
        { title: '完成', body: '找到订单后即可查看状态或继续操作。', image_url: '/tutorials/step-4.svg' },
      ],
    },
    {
      id: 't4', slug: '2fa-guide', category: 'security', title: '使用 2FA 工具生成验证码',
      summary: '密钥只在浏览器内计算，不会上传。',
      cover_url: '/tutorials/step-4.svg', sort_order: 4,
      steps: [
        { title: '获取密钥', body: '从你的服务商处获取 Base32 密钥或 otpauth 链接。', image_url: '/tutorials/step-1.svg' },
        { title: '粘贴密钥', body: '在 2FA 工具页粘贴密钥，点击生成验证码。', image_url: '/tutorials/step-2.svg' },
        { title: '复制使用', body: '在 30 秒内复制 6 位验证码完成验证。', image_url: '/tutorials/step-4.svg' },
      ],
    },
  ],
}

export async function getTutorials() {
  if (USE_REAL_API) return delegate('getTutorials')()
  await delay(); return ok(mockTutorials)
}
export async function getTutorial(slug) {
  if (USE_REAL_API) return delegate('getTutorial')(slug)
  await delay()
  const found = mockTutorials.items.find((t) => t.slug === slug)
  if (!found) return fail('NOT_FOUND', `教程不存在：${slug}`)
  return ok({ tutorial: found })
}

// ---------------------------------------------------------------------------
// 公告
// ---------------------------------------------------------------------------
const mockAnnouncements = [
  { id: 'a1', title: '系统升级通知', content: '本周日凌晨 2:00-4:00 进行系统维护，期间下单可能受影响，请提前安排。', pinned: true, published_at: '2026-11-16T09:00:00Z' },
  { id: 'a2', title: '新增查订单功能', content: '现在可以通过邮箱快速查询订单，登录后还可预填账号邮箱。', pinned: false, published_at: '2026-11-12T09:00:00Z' },
  { id: 'a3', title: '注册即送优惠券', content: '新用户注册自动发放一张无门槛优惠券，结账时可在「我的券」中查看。', pinned: false, published_at: '2026-11-10T09:00:00Z' },
]

export async function getAnnouncements() {
  if (USE_REAL_API) return delegate('getAnnouncements')()
  await delay(); return ok({ items: mockAnnouncements })
}

// ---------------------------------------------------------------------------
// 查单 / 工单（按邮箱）
// ---------------------------------------------------------------------------
export async function lookupOrders(email) {
  if (USE_REAL_API) return delegate('lookupOrders')(email)
  await delay()
  const mine = readOrdersLocally().filter((o) => o.email === email)
  return ok({ items: mine.map((o) => ({
    order_no: o.order_no, email: o.email,
    product_name: o.snapshot?.product?.name || '数字商品',
    amount_minor: o.snapshot?.total_amount_minor || 0,
    order_status: o.order_status, delivery_status: o.delivery_status,
    created_at: o.created_at, access_token: o.access_token,
  })) })
}

const mockTickets = []
export async function createTicket(args) {
  if (USE_REAL_API) return delegate('createTicket')(args)
  await delay()
  const ticket = { id: 'TK' + Date.now(), ...args, created_at: new Date().toISOString(), status: 'open' }
  mockTickets.unshift(ticket)
  return ok(ticket)
}
export async function getTickets(email) {
  if (USE_REAL_API) return delegate('getTickets')(email)
  await delay(); return ok({ items: mockTickets.filter((t) => t.email === email) })
}
export async function uploadTicketAttachments(ticketId, files, email) {
  if (USE_REAL_API) return delegate('uploadTicketAttachments')(ticketId, files, email)
  await delay(); return ok({ items: [] })
}
export async function replyTicket(ticketId, email, content) {
  if (USE_REAL_API) return delegate('replyTicket')(ticketId, email, content)
  await delay(); return fail('UNSUPPORTED', '演示模式暂不支持回复工单')
}
export async function closeTicket(ticketId, email) {
  if (USE_REAL_API) return delegate('closeTicket')(ticketId, email)
  await delay(); return fail('UNSUPPORTED', '演示模式暂不支持关闭工单')
}
export async function markTicketViewed(ticketId, email) {
  if (USE_REAL_API) return delegate('markTicketViewed')(ticketId, email)
  await delay(); return ok({})
}

const minor = (m) => ((m || 0) / 100).toFixed(2)
