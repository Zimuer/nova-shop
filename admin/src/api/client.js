/** 管理后台 API 客户端：自动附带 JWT，401 时清除登录态并跳转。 */

// 默认走同源相对路径，由 nginx 反代 /api 与 /admin 到后端；本地直连可设 VITE_API_BASE
const BASE = (() => {
  const v = import.meta.env.VITE_API_BASE
  if (v === undefined || v === null || v === '') return ''
  return String(v).replace(/\/$/, '')
})()
const TOKEN_KEY = 'nova_admin_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = 'Bearer ' + token
  let res, json
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    json = await res.json()
  } catch (e) {
    throw new Error('无法连接服务器，请确认后端已启动')
  }
  if (res.status === 401 || json?.error?.code === 'UNAUTHORIZED' || json?.error?.code === 'ADMIN_REQUIRED') {
    clearToken()
    if (!location.pathname.startsWith('/login')) location.href = '/login'
    throw new Error(json?.error?.message || '请先登录')
  }
  if (json.error) throw new Error(json.error.message || json.error.code)
  return json.data
}

/** 登录（公开接口，不带 token）。 */
export async function captcha() {
  const res = await fetch(BASE + '/api/v1/auth/captcha')
  const json = await res.json()
  if (json.error) throw new Error(json.error.message || '验证码获取失败')
  return json.data
}

export async function login(email, password, captchaId, captchaCode) {
  const res = await fetch(BASE + '/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, captcha_id: captchaId, captcha_code: captchaCode }),
  })
  const json = await res.json()
  if (json.error) throw new Error(json.error.message || '登录失败')
  return json.data
}

/** 校验当前 token 是否为管理员。 */
export async function me() {
  return request('/api/v1/auth/me')
}

// 通用 CRUD 封装
export const api = {
  get: (p) => request(p),
  post: (p, b) => request(p, { method: 'POST', body: b }),
  put: (p, b) => request(p, { method: 'PUT', body: b }),
  del: (p) => request(p, { method: 'DELETE' }),

  dashboard: () => request('/admin/v1/dashboard'),
  categories: () => request('/admin/v1/categories'),
  saveCategory: (c) => request('/admin/v1/categories', { method: 'POST', body: c }),
  deleteCategory: (id) => request('/admin/v1/categories/' + id, { method: 'DELETE' }),

  products: (p, size, keyword) => request(`/admin/v1/products?page=${p}&size=${size}${keyword ? '&keyword=' + encodeURIComponent(keyword) : ''}`),
  saveProduct: (b) => request('/admin/v1/products', { method: 'POST', body: b }),
  deleteProduct: (id) => request('/admin/v1/products/' + id, { method: 'DELETE' }),
  toggleOffer: (id, orderable) => request(`/admin/v1/offers/${id}/toggle?orderable=${orderable}`, { method: 'POST' }),

  articles: (p, size, category) => request(`/admin/v1/articles?page=${p}&size=${size}${category && category !== 'all' ? '&category=' + encodeURIComponent(category) : ''}`),
  saveArticle: (a) => request('/admin/v1/articles', { method: 'POST', body: a }),
  deleteArticle: (id) => request('/admin/v1/articles/' + id, { method: 'DELETE' }),

  users: (p, size, keyword) => request(`/admin/v1/users?page=${p}&size=${size}${keyword ? '&keyword=' + encodeURIComponent(keyword) : ''}`),
  saveUser: (b) => request('/admin/v1/users', { method: 'POST', body: b }),
  toggleUser: (id, active) => request(`/admin/v1/users/${id}/toggle?active=${active}`, { method: 'POST' }),

  orders: (p, size, status, keyword) => request(`/admin/v1/orders?page=${p}&size=${size}${status && status !== 'all' ? '&status=' + status : ''}${keyword ? '&keyword=' + encodeURIComponent(keyword) : ''}`),
  orderDetail: (id) => request('/admin/v1/orders/' + id),
  refund: (id, note) => request('/admin/v1/orders/' + id + '/refund', { method: 'POST', body: { note } }),

  codes: (p, size, offerId) => request(`/admin/v1/codes?page=${p}&size=${size}${offerId ? '&offer_id=' + encodeURIComponent(offerId) : ''}`),
  importCodes: (offerId, codes) => request('/admin/v1/codes/import', { method: 'POST', body: { offer_id: offerId, codes } }),

  tickets: (status) => request('/admin/v1/tickets' + (status && status !== 'all' ? '?status=' + status : '')),
  ticketDetail: (id) => request('/admin/v1/tickets/' + id),
  updateTicket: (id, status, assignee) => request('/admin/v1/tickets/' + id, { method: 'POST', body: { status, assignee } }),
  replyTicket: (id, content, author) => request('/admin/v1/tickets/' + id + '/reply', { method: 'POST', body: { content, author } }),

  // 商品规格（第一个 offer）
  variants: (offerId) => request(`/admin/v1/offers/${offerId}/variants`),
  saveVariant: (offerId, b) => request(`/admin/v1/offers/${offerId}/variants`, { method: 'POST', body: b }),
  deleteVariant: (offerId, id) => request(`/admin/v1/offers/${offerId}/variants/${id}`, { method: 'DELETE' }),

  // 优惠券
  coupons: () => request('/admin/v1/coupons'),
  saveCoupon: (b) => request('/admin/v1/coupons', { method: 'POST', body: b }),
  deleteCoupon: (id) => request('/admin/v1/coupons/' + id, { method: 'DELETE' }),

  // 使用教程
  tutorials: () => request('/admin/v1/tutorials'),
  saveTutorial: (b) => request('/admin/v1/tutorials', { method: 'POST', body: b }),
  deleteTutorial: (id) => request('/admin/v1/tutorials/' + id, { method: 'DELETE' }),

  // 平台公告
  announcements: () => request('/admin/v1/announcements'),
  saveAnnouncement: (b) => request('/admin/v1/announcements', { method: 'POST', body: b }),
  deleteAnnouncement: (id) => request('/admin/v1/announcements/' + id, { method: 'DELETE' }),

  // 通用图片上传：返回 { url, file_name, file_size }
  uploadImage: async (file) => {
    const form = new FormData()
    form.append('file', file)
    const headers = {}
    const token = getToken()
    if (token) headers.Authorization = 'Bearer ' + token
    let res, json
    try {
      res = await fetch(BASE + '/admin/v1/uploads/image', { method: 'POST', headers, body: form })
      json = await res.json()
    } catch (e) { throw new Error('无法连接服务器，请确认后端已启动') }
    if (res.status === 401 || json?.error?.code === 'UNAUTHORIZED' || json?.error?.code === 'ADMIN_REQUIRED') {
      clearToken()
      if (!location.pathname.startsWith('/login')) location.href = '/login'
      throw new Error(json?.error?.message || '请先登录')
    }
    if (json.error) throw new Error(json.error.message || json.error.code)
    return json.data
  },
}
