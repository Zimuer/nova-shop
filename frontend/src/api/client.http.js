/**
 * 真实后端 API 客户端（连接 Spring Boot 后端）。
 * 与 client.js（mock）导出完全相同的函数签名和响应信封，页面组件无需改动。
 *
 * API 基址约定（容器化/生产部署关键）：
 *  - 默认 ''（同源相对路径）：请求 /api/v1/... 由部署时的 nginx 反向代理到后端。
 *    前端与 API 同域，浏览器无跨域问题，后端无需暴露公网端口。
 *  - 本地开发若要直连后端：构建时设置 VITE_API_BASE=http://127.0.0.1:8080。
 */
const BASE = (() => {
  const v = import.meta.env.VITE_API_BASE
  if (v === undefined || v === null || v === '') return ''
  return String(v).replace(/\/$/, '')
})()
const STORAGE_KEY = 'nova_orders'
const TOKEN_KEY = 'nova_user_token'

const newRequestId = () =>
  'req_' + Math.random().toString(16).slice(2, 18).padEnd(16, '0').slice(0, 16)

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  try {
    const res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return await res.json()
  } catch (e) {
    return { error: { code: 'NETWORK', message: '无法连接服务器，请稍后重试' }, request_id: newRequestId() }
  }
}

/** 带用户 JWT 的请求（登录态接口） */
async function authRequest(path, { method = 'GET', body } = {}) {
  const token = getUserToken()
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = 'Bearer ' + token
  try {
    const res = await fetch(BASE + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    })
    return await res.json()
  } catch (e) {
    return { error: { code: 'NETWORK', message: '无法连接服务器' }, request_id: newRequestId() }
  }
}

// ---------------------------------------------------------------------------
// Token 存储：记住我 → localStorage； otherwise sessionStorage
// ---------------------------------------------------------------------------
export const getUserToken = () => localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY)
export const setUserToken = (t, remember = true) => {
  if (!t) { clearUserToken(); return }
  if (remember) {
    sessionStorage.removeItem(TOKEN_KEY)
    localStorage.setItem(TOKEN_KEY, t)
  } else {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.setItem(TOKEN_KEY, t)
  }
}
export const clearUserToken = () => {
  localStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
}

// ---------------------------------------------------------------------------
// 认证
// ---------------------------------------------------------------------------
export async function register({ email, password, displayName, captchaId, captchaCode }) {
  const body = { email, password, display_name: displayName }
  if (captchaId) { body.captcha_id = captchaId; body.captcha_code = captchaCode }
  const res = await request('/api/v1/auth/register', { method: 'POST', body })
  if (res.data?.access_token) setUserToken(res.data.access_token, true)
  return res
}
export async function login({ email, password, captchaId, captchaCode, remember = true }) {
  const body = { email, password }
  if (captchaId) { body.captcha_id = captchaId; body.captcha_code = captchaCode }
  const res = await request('/api/v1/auth/login', { method: 'POST', body })
  if (res.data?.access_token) setUserToken(res.data.access_token, remember)
  return res
}
export async function logout() { clearUserToken() }
export async function getMe() { return authRequest('/api/v1/auth/me') }
export async function getCaptcha() { return request('/api/v1/auth/captcha') }
export async function forgotPassword({ email }) {
  return request('/api/v1/auth/forgot-password', { method: 'POST', body: { email } })
}
export async function resetPassword({ token, password }) {
  return request('/api/v1/auth/reset-password', { method: 'POST', body: { token, password } })
}

// ---------------------------------------------------------------------------
// 商品 / 报价
// ---------------------------------------------------------------------------
export async function getOffers({ category, cursor = null, limit = 20 } = {}) {
  const p = new URLSearchParams()
  if (category && category !== 'all') p.set('category', category)
  if (cursor) p.set('cursor', cursor)
  p.set('limit', String(limit))
  return request('/api/v1/offers?' + p.toString())
}
export async function getOffer(slug) {
  return request('/api/v1/offers/' + encodeURIComponent(slug))
}
export async function getCategories() {
  return request('/api/v1/categories')
}
export async function getPaymentConfig() { return request('/api/v1/payments/config') }
export async function getDemoQr(orderNo, amountMinor) {
  return request(`/api/v1/payments/demo-qr?order_no=${encodeURIComponent(orderNo)}&amount=${amountMinor}`)
}

// ---------------------------------------------------------------------------
// 帮助中心 / 教程 / 公告
// ---------------------------------------------------------------------------
export async function getArticles({ category } = {}) {
  const p = new URLSearchParams()
  if (category && category !== 'all') p.set('category', category)
  return request('/api/v1/articles?' + p.toString())
}
export async function getArticle(slug) {
  return request('/api/v1/articles/' + encodeURIComponent(slug))
}
export async function getTutorials() { return request('/api/v1/tutorials') }
export async function getTutorial(slug) { return request('/api/v1/tutorials/' + encodeURIComponent(slug)) }
export async function getAnnouncements() { return request('/api/v1/announcements') }

// ---------------------------------------------------------------------------
// 订单 / 支付
// ---------------------------------------------------------------------------
export async function createOrder({ offerId, method, email, offerVersion, quantity = 1, variantId, couponCode }) {
  const body = { offer_id: offerId, method, email, offer_version: offerVersion, quantity }
  if (variantId !== undefined && variantId !== null && variantId !== '') body.variant_id = variantId
  if (couponCode) body.coupon_code = couponCode
  const res = await request('/api/v1/orders', { method: 'POST', body })
  if (res.data) saveOrderLocally(res.data)
  return res
}
export async function getOrder(orderNo, token) {
  return request('/api/v1/orders/' + encodeURIComponent(orderNo) + '?t=' + encodeURIComponent(token || ''))
}
export async function getMyOrders({ page = 1, size = 10, status } = {}) {
  const p = new URLSearchParams({ page: String(page), size: String(size) })
  if (status && status !== 'all') p.set('status', status)
  return authRequest('/api/v1/orders/mine?' + p.toString())
}
export async function simulatePayment(orderNo) {
  const res = await request('/api/v1/orders/' + encodeURIComponent(orderNo) + '/pay', { method: 'POST', body: {} })
  if (res.data) upsertOrderLocally(res.data)
  return res
}
export async function submitDelivery(orderNo, payload = {}) {
  const res = await request('/api/v1/orders/' + encodeURIComponent(orderNo) + '/deliver', { method: 'POST', body: payload })
  if (res.data) upsertOrderLocally(res.data)
  return res
}
export async function lookupOrders(email) {
  return request('/api/v1/orders/lookup?email=' + encodeURIComponent(email || ''))
}

// ---------------------------------------------------------------------------
// 优惠券
// ---------------------------------------------------------------------------
export async function getMyCoupons() { return authRequest('/api/v1/coupons/mine') }
export async function validateCoupon({ code, amountMinor }) {
  return request('/api/v1/coupons/validate', { method: 'POST', body: { code, amount_minor: amountMinor } })
}

// ---------------------------------------------------------------------------
// 工单
// ---------------------------------------------------------------------------
export async function createTicket(args) {
  const body = {
    email: args.email,
    order_no: args.orderNo,
    title: args.title,
    content: args.content,
    priority: args.priority,
  }
  return request('/api/v1/tickets', { method: 'POST', body })
}
export async function getTickets(email) {
  return request('/api/v1/tickets?email=' + encodeURIComponent(email || ''))
}
export async function uploadTicketAttachments(ticketId, files, email) {
  const form = new FormData()
  if (email) form.append('email', email)
  files.forEach((f) => form.append('files', f))
  try {
    const res = await fetch(BASE + '/api/v1/tickets/' + encodeURIComponent(ticketId) + '/attachments', {
      method: 'POST', body: form,
    })
    return await res.json()
  } catch (e) {
    return { error: { code: 'NETWORK', message: '附件上传失败' }, request_id: newRequestId() }
  }
}
export async function replyTicket(ticketId, email, content) {
  return request('/api/v1/tickets/' + encodeURIComponent(ticketId) + '/replies', {
    method: 'POST', body: { email, content },
  })
}
export async function closeTicket(ticketId, email) {
  return request('/api/v1/tickets/' + encodeURIComponent(ticketId) + '/close', {
    method: 'POST', body: { email },
  })
}
export async function markTicketViewed(ticketId, email) {
  return request('/api/v1/tickets/' + encodeURIComponent(ticketId) + '/view', {
    method: 'POST', body: { email },
  })
}

// ---------------------------------------------------------------------------
// 本地订单缓存（查单/展示用）
// ---------------------------------------------------------------------------
export function saveOrderLocally(order) {
  const orders = readOrdersLocally()
  orders.unshift({ ...order, _created_at: order.created_at })
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders.slice(0, 20)))
}
function upsertOrderLocally(order) {
  const orders = readOrdersLocally()
  const idx = orders.findIndex((o) => o.order_no === order.order_no)
  if (idx >= 0) orders[idx] = { ...order, _created_at: orders[idx]._created_at }
  else orders.unshift({ ...order, _created_at: order.created_at })
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders.slice(0, 20)))
}
export function readOrdersLocally() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') } catch { return [] }
}
export function getPendingOrders() {
  return readOrdersLocally().filter((o) => o.order_status !== 'paid')
}
export function removeOrderLocally(orderNo) {
  const orders = readOrdersLocally().filter((o) => o.order_no !== orderNo)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders))
}

export { STORAGE_KEY }
