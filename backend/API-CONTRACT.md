# API 契约 · v1

> 前端 `frontend/src/api/client.js` 已严格按本契约用 mock 实现。
> 后端落地时保持路径、字段名、信封格式不变，前端组件即可零改动切换为真实接口。

---

## 1. 统一响应信封

**成功**

```json
{
  "data": { "...": "..." },
  "request_id": "req_29bd7b1067dc7e6f2c67"
}
```

**失败**

```json
{
  "error": {
    "code": "PRICE_CHANGED",
    "message": "价格已变动，请刷新页面后重试"
  },
  "request_id": "req_c7f38ca748a0fba01a87"
}
```

**规则**

- `data` 与 `error` 互斥，不会同时出现。
- `request_id`：`req_` + 16 位 hex，每个响应都有，用于全链路排障。
- `error.code`：大写下划线枚举；`error.message`：可直接展示给用户的中文。
- **不要**在对外错误里泄露内部路径（参考站把「接口不存在：/api/health」直接返回，是反面案例）。

**错误码枚举**

| code | 含义 |
|---|---|
| `NOT_FOUND` | 资源不存在 |
| `NOT_ORDERABLE` | 商品不可下单，`message` 给出原因 |
| `METHOD_UNAVAILABLE` | 支付渠道维护中 |
| `PRICE_CHANGED` | 报价版本/价格不一致，需刷新 |
| `INVALID_EMAIL` | 联系邮箱格式错误 |
| `INVALID_ACCOUNT` | 开通账号格式错误 |
| `INVALID_TICKET` | 人工工单信息不全 |
| `FORBIDDEN` | 订单访问凭据无效 |
| `INTERNAL` | 服务端内部错误 |

---

## 2. 接口清单

### `GET /api/v1/offers`

商品列表 + 分类 + 各渠道报价。对应 `sql/schema.sql` 的 `v_offers` 视图。

**Query**：`category`（可选）、`cursor`（游标分页）、`limit`（默认 20）

**Response.data**

```json
{
  "categories": [{ "id": "license", "name": "软件授权", "count": 3 }],
  "items": [{
    "id": "off_nova-pro-1y",
    "product": { "id": "nova-pro", "name": "Nova 图像工具 Pro", "sku": "LIC-NOVA-PRO-1Y", "slug": "nova-pro" },
    "plan": { "id": "pln_nova-pro-1y", "name": "Nova 图像工具 Pro · 年卡", "slug": "nova-pro-1y", "duration_value": 1, "duration_unit": "year" },
    "category": { "id": "license", "name": "软件授权" },
    "kind": "license",
    "flow": "standard",
    "delivery_method": "redeem_code",
    "delivery_mode": "stock",
    "list_price_minor": 29900,
    "price_minor": 19900,
    "currency": "CNY",
    "price_tier": "standard",
    "max_quantity": 1,
    "orderable": true,
    "unavailable_reason": null,
    "offer_version": 3,
    "sold_count": 1286,
    "badge": "最常买",
    "featured": true,
    "term": "1 年",
    "spec_text": "一年授权 · 1 台设备 · 卡密自动发放",
    "specs": [["授权方式", "付款后自动发放激活码"]],
    "includes": ["全功能解锁"],
    "buyer_requirements": "付款后自动发放激活码…",
    "after_sales_days": 30,
    "after_sales_terms": "…",
    "service_notes": [{ "title": "联系客服", "body": "…" }],
    "payment_options": [{
      "method": "alipay",
      "price_minor": 19900,
      "list_price_minor": 29900,
      "offer_version": 3,
      "orderable": true
    }]
  }],
  "next_cursor": null
}
```

### `GET /api/v1/offers/:slug`

按 `plan.slug` 或 `offer.id` 查单个商品。Response.data = `{ item: { ...同上 } }`。

### `GET /api/v1/categories`

Response.data = `{ categories: [{ id, name, count }] }`。

### `GET /api/v1/articles` / `GET /api/v1/articles/:slug`

帮助中心。文章正文用结构化 block（`p / h2 / list / steps / note / table`），前端零依赖渲染。

### `POST /api/v1/orders` · 创建订单

**Request Body**

```json
{
  "offer_id": "off_nova-pro-1y",
  "method": "alipay",
  "email": "you@example.com",
  "offer_version": 3,
  "quantity": 1
}
```

**服务端必须做的五件事**

1. 查 `offers.orderable` 与 `payment_options.orderable`，不可用则拒绝。
2. **校验 `offer_version`**：与当前 `payment_options.version` 不一致 → `PRICE_CHANGED`。
3. **订单快照**：把 product / plan / method / price / version 冻结进 `orders.product_snapshot_json`、`price_snapshot_json` 与 `order_items`。
4. 生成 `order_no`（唯一）+ `access_token`（`secrets.token_urlsafe(32)`，**数据库只存 SHA-256**）。
5. 发订单链接邮件 `/orders/{order_no}?t={access_token}`。

**Response.data**

```json
{
  "order_no": "NVXXXX",
  "access_token": "明文仅此一次返回",
  "email": "you@example.com",
  "snapshot": { "product": {}, "plan": {}, "method": "alipay", "total_amount_minor": 19900, "offer_version": 3 },
  "order_status": "pending_payment",
  "delivery_status": "pending",
  "payment": { "method": "alipay", "qr_code_url": null, "expire_at": "..." },
  "created_at": "..."
}
```

> USDT 渠道的 `payment` 额外返回 `network` / `address` / `amount` / `expire_at`。

### `GET /api/v1/orders/:no?t=<access_token>` · 查询订单

- 校验 `t` 的 hash 与 `orders.access_token_hash` 一致；不一致 → `FORBIDDEN`。
- 返回订单当前状态（**双状态都要返回**）与 `delivery_payload`。

### `POST /api/v1/orders/:no/pay` · 模拟支付（仅演示）

真实环境由支付网关异步回调触发，前端的「模拟支付成功」按钮对应这个演示接口。生产环境**不应暴露**。

### `POST /api/v1/orders/:no/deliver` · 提交交付信息

按 `delivery_mode` 分支：

| 模式 | 请求体 | 服务端行为 |
|---|---|---|
| `stock` | `{}` | 原子取卡（`SELECT ... FOR UPDATE SKIP LOCKED`），库存 -1，返回卡密 |
| `voucher` | `{}` | 生成下载链接，7 天有效，可重复生成 |
| `activation` | `{ "account": "邮箱" }` | 校验账号存在 → 开通任务 → 更新交付状态 |
| `manual` | `{ "contact": "...", "requirement": "..." }` | 创建工单，状态 `processing` |

### `POST /api/v1/payments/notify/:method` · 支付回调（真实环境）

四步缺一不可：**验签 → 幂等键去重 → 金额核对 → 状态流转**。原始报文写入 `payment_callbacks.raw_body`。

---

## 3. 双状态机

```
订单状态 order_status:
  created → pending_payment → paid → (refunding → refunded)
                              ↓
                          closed / cancelled

交付状态 delivery_status:
  pending → processing → succeeded / failed
                 ↑            │
                 └──── 重试 ───┘
```

> 「付款成功不代表订阅已开通；账号检测通过也不代表已完成交付。」
> 这两句话说明状态必须分开存——否则无法表达「已付款但开通失败」。

---

## 4. 金额约定

- 所有金额字段以**整数分**存储，命名统一带 `_minor` 后缀。
- `19900` = ¥199.00；USDT 同理用 `usdt_minor` 独立计价，手续费用 `usdt_fee_minor` 单列。
- 禁止用 `float` / `double`，数据库用 `BIGINT`，代码用整数类型。

---

## 5. 认证与用户（v0.2 新增）

JWT 无状态认证，`Authorization: Bearer <token>`。密码 BCrypt，角色 `USER` / `ADMIN`。
默认管理员：`admin@nova.shop` / `<ADMIN_DEFAULT_PWD>`（用 `ADMIN_EMAIL` / `ADMIN_PASSWORD` 环境变量覆盖）。

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| POST | `/api/v1/auth/register` | 公开 | 注册：`{email, password(≥8), display_name?}` → `{access_token, user}` |
| POST | `/api/v1/auth/login` | 公开 | 登录：用户/管理员通用，返回 JWT |
| GET | `/api/v1/auth/me` | USER | 当前用户 `{id, email, display_name, role, status}` |
| GET | `/api/v1/orders/mine?page&size&status` | USER | 我的订单（按 `user_id` 关联，无需 token 参数） |

登录用户下单时，订单自动关联 `user_id`；查询单个订单 `/orders/:no` 时，除 `?t=<token>` 外，
登录用户也可凭 JWT 查看自己的订单。免登录流程完全兼容。

失败码：`UNAUTHORIZED` / `BAD_CREDENTIALS` / `EMAIL_EXISTS` / `USER_DISABLED` / `WEAK_PASSWORD` / `ADMIN_REQUIRED`。

---

## 6. 支付适配层（v0.2 新增）

抽象 `PaymentGateway`（`create` / `verify`），订单服务只依赖接口：

| 渠道 method | 网关 | 模式 | 说明 |
|---|---|---|---|
| `alipay` | AlipayGateway | mock / sandbox / live | 配 `ALIPAY_APP_ID`+`ALIPAY_PRIVATE_KEY`+`ALIPAY_PUBLIC_KEY` 后走 RSA2 真实签名；未配置自动降级 mock |
| `wechat` | WechatGateway | mock | V3 需商户证书+APIv3 密钥，当前占位降级 mock |
| `usdt_trc20` / `usdt_bep20` | UsdtGateway | mock | 展示收款地址，链上确认由回调/人工核对 |

- `POST /api/v1/orders` 创建时调用网关生成支付参数，落库到 `payments.pay_params_json`，
  并在响应的 `payment` 中返回 `mode` / `qr_code_url` / `checkout_url` / `address` / `instruction`。
- `GET /api/v1/payments/config` → 可用渠道列表。
- `GET /api/v1/payments/demo-qr?order_no&amount` → 演示二维码 data URI。
- `POST /api/v1/payments/notify/:method` 回调验签改由网关处理：alipay=RSA2（公钥验签，兼容 `total_amount`/`out_trade_no` 字段），其余=HMAC。

生产接支付宝：环境变量填密钥、`ALIPAY_SANDBOX=false`、回调改公网地址；微信需接 `wechatpay-java` SDK。

---

## 7. 管理后台 API `/admin/v1/**`（v0.2 新增，需 ADMIN 角色）

统一信封不变。管理前端在 `admin/`（React+Vite，端口 5175）。

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/admin/v1/dashboard` | 仪表盘统计 + 最近订单 |
| GET/POST | `/admin/v1/categories` | 分类列表 / 保存 |
| DELETE | `/admin/v1/categories/:id` | 删除（有商品时拒绝） |
| GET/POST | `/admin/v1/products?page&size&keyword` | 商品分页列表 / 保存（product+plan+offer+渠道价，改价自动 version+1） |
| DELETE | `/admin/v1/products/:id` | 删除商品及报价/方案 |
| POST | `/admin/v1/offers/:id/toggle?orderable` | 上架/下架 |
| GET/POST | `/admin/v1/articles?page&size&category` | 帮助文章列表 / 保存 |
| DELETE | `/admin/v1/articles/:id` | 删除文章 |
| GET/POST | `/admin/v1/users?page&size&keyword` | 用户列表 / 保存（含改密、改角色） |
| POST | `/admin/v1/users/:id/toggle?active` | 启用/禁用用户 |
| GET | `/admin/v1/orders?page&size&status&keyword` | 订单列表 |
| GET | `/admin/v1/orders/:id` | 订单详情（订单项 + 状态流水 + 交付记录） |
| POST | `/admin/v1/orders/:id/refund` | 管理员标记退款（仅改状态，不调用渠道退款） |
| GET | `/admin/v1/codes?page&size&offer_id` | 卡密列表 |
| POST | `/admin/v1/codes/import` | 批量导入卡密（去重） |
| GET | `/admin/v1/tickets` / POST `/admin/v1/tickets/:id` | 工单列表 / 更新 |

> 管理端退款、手动交付等「钱与货」操作，生产环境应增加二次确认与操作审计日志。

---

## 8. yy9 对齐功能（v0.3 新增）

### 8.1 商品规格
- 商品列表/详情的 `item.variants`：`{id,name,sku,price_minor,list_price_minor,stock_status,stock_qty,orderable,attributes_json}`。
- `stock_status`：`in_stock` / `low_stock` / `out_of_stock`。无规格商品回退到 `payment_options` 报价。
- `POST /api/v1/orders` 增加 `variant_id`：选中后以规格价为准，规格版本参与 `offer_version` 校验，库存原子扣减。
- 后台：`GET/POST /admin/v1/offers/:offerId/variants`、`DELETE /admin/v1/offers/:offerId/variants/:id`。

### 8.2 优惠券
- 注册自动发放 `NEW50`（满 50 减 5）与 `NEW100`（满 100 减 10），**从领取时算 7 天有效**。
- `GET /api/v1/coupons/mine`（需登录）：可用券列表。
- `POST /api/v1/coupons/validate` `{code,amount_minor,offer_id?}`：校验并返回 `discount_minor`。
- `POST /api/v1/orders` 增加 `coupon_code`；登录用户不填时自动选择抵扣最多的券。
- 订单响应新增 `total_amount_minor`、`discount_minor`、`coupon`。
- 后台：`GET/POST /admin/v1/coupons`、`DELETE /admin/v1/coupons/:id`（POST 带 id 为更新）。

### 8.3 图文教程与公告
- `GET /api/v1/tutorials` → `{categories,items}`；`GET /api/v1/tutorials/:slug` → `{tutorial}`。
- `GET /api/v1/announcements` → `{items}`，置顶优先。
- 后台：`GET/POST /admin/v1/tutorials`、`GET/POST /admin/v1/announcements`，DELETE 按 id。

### 8.4 登录安全
- `GET /api/v1/auth/captcha` → `{captcha_id,svg}`，登录/注册必须携带 `captcha_id` + `captcha_code`，校验后即失效。
- `AuthReq` 增加 `remember`：勾选后 JWT 有效期 30 天，否则沿用 `app.jwt.expire-hours`。
- `POST /api/v1/auth/forgot-password` `{email}` → 演示环境直接返回 `reset_token`（真实环境应发邮件）。
- `POST /api/v1/auth/reset-password` `{token,password}` 设置新密码。

### 8.5 查订单与工单
- `GET /api/v1/orders/lookup?email=` → 最近 30 天订单，带 30 分钟有效的 `access_token`（查单令牌）；
  该令牌也可作为 `GET /api/v1/orders/:no?t=` 的鉴权凭据。
- `POST /api/v1/tickets` `{email,order_no,title,content,priority}`（游客提交）；`GET /api/v1/tickets?email=` 查询，
  返回 `attachments` 与客服 `replies`。

### 8.6 支付渠道调整
- 仅保留 `alipay` / `wechat`；数据库 `payment_options` 与 `payment_configs` 中的 USDT 记录已清理，
  `GET /api/v1/payments/config` 不再返回 USDT。

### 8.7 工单附件
- `POST /api/v1/tickets/{id}/attachments` multipart/form-data，字段名 `files`，最多 5 个；必须同时带 `email` 字段校验工单归属；
  图片 JPG/PNG 单文件 ≤8MB，视频 MP4/WEBM 单文件 ≤48MB。
- 文件保存在服务端 `${app.upload.dir:./uploads/tickets}/{ticketId}/`，通过 `/uploads/tickets/**` 静态访问（已放行）。
- `GET /api/v1/tickets?email=` 的每条工单返回 `attachments: [{file_name,file_url,file_size}]`。

### 8.8 管理端通用图片上传
- `POST /admin/v1/uploads/image` multipart/form-data，字段名 `file`（需 ADMIN JWT）。
- 支持 JPG/PNG/GIF/WEBP/SVG，单张 ≤8MB；保存到 `${app.upload.image-dir:./uploads/images}/yyyy/MM/{uuid}.{ext}`。
- 返回 `{ url: "/uploads/images/yyyy/MM/xxx.png", file_name, file_size }`，URL 可直接写入 Markdown `![](url)` 或教程步骤 `image_url`。
- 通过 `/uploads/images/**` 静态访问（已放行）。用于公告/帮助文章 Markdown 贴图、教程封面与步骤图。

### 8.9 商品替换为 tokyo112 清单（2026-11-19）
- `sql/migration-tokyo-products.sql`（幂等）：新增 `products.image_url`；上架 12 个 tokyo 商品（ChatGPT Go/Plus/Pro 10x/20x/50x、Muse-1B、Codex 250/500/2500、升级套餐、招收代理、改价专用），价格/分类/销量对齐参考站点；旧商品下架保留。`v_offers.product` 通过 `jsonb_build_object` 显式包含 `image_url`（见脚本末尾视图定义）。
- 商品图位于 `frontend/public/products/*.png`，接口返回 `product.image_url = /products/xxx.png`。管理端商品编辑表单已支持上传/更换 `image_url`（`POST /admin/v1/products` 写回）。

### 8.10 工单查看与回复（2026-11-19）
- 管理端 `GET /admin/v1/tickets/{id}` 返回工单详情：`order_no`、`requirement`、`attachments`、`replies` 等（需 ADMIN JWT）。
- 管理端 `POST /admin/v1/tickets/{id}/reply` `{content, author}` 新增客服回复；首条回复会把 `pending/open` 自动流转为 `processing`。
- 数据库表 `ticket_replies`（见 `sql/migration-ticket-replies.sql`），游客 `GET /api/v1/tickets?email=` 也会返回 `replies`，用户可在「我的工单」中看到客服回复。

### 8.11 用户工单闭环（2026-11-19）
- `POST /api/v1/tickets/{id}/replies` `{email, content}`：用户追加回复，服务端按 `tickets.contact` 校验邮箱；角色记为 `user`。
- `POST /api/v1/tickets/{id}/close` `{email}`：**仅用户可关闭工单**，状态置为 `done`，表示用户确认完成。
- `POST /api/v1/tickets/{id}/view` `{email}`：用户查看工单后写入 `tickets.user_last_viewed_at`，清零未读。
- `GET /api/v1/tickets?email=` 每条工单额外返回：
  - `unread_count`：用户最近查看之后新增的客服回复数；
  - `replies[].role`：`admin` / `user`。
- 管理端不能以 `done/closed` 调用 `POST /admin/v1/tickets/{id}`，会返回 `INVALID_PARAM: 工单只能由用户关闭`；管理端仅允许回复与标记处理中。
