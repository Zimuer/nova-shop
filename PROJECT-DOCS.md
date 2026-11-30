# Nova 数字商城 · 项目详细文档

> 版本：v1.0 ｜ 更新日期：2026-11-20
> 本文是项目的完整技术参考：架构、模块、数据模型、API、业务流程、配置与运维要点。
> 部署操作见 `DEPLOYMENT.md`；接口逐字段契约见 `backend/API-CONTRACT.md`；快速上手见 `PROJECT-HANDOFF.md`。

---

## 1. 项目概述

### 1.1 一句话定位

虚拟商品自动发卡商城：用户浏览商品 → 注册/登录 → 下单 → 支付 → 自动交付（卡密/兑换码/账号/人工工单），配套管理后台、工单客服闭环、Markdown 公告与帮助中心。

### 1.2 核心能力

| 域 | 能力 |
|---|---|
| 商品 | 分类浏览、搜索、详情、多规格（variants）、多渠道报价、库存状态、AI 风格示意图 |
| 交易 | 创建订单、优惠券、报价版本防旧价下单、模拟支付/支付宝沙箱、支付回调幂等、自动/人工交付 |
| 用户 | 注册登录、SVG 验证码、JWT（记住我）、邮箱找回密码、2FA TOTP、我的订单 |
| 工单 | 用户提交/回复/查看/关闭，客服回复，未读角标，附件上传（图/视频），状态机闭环 |
| 内容 | 公告（Markdown + 粘贴图）、帮助中心（Markdown）、图文教程（封面/步骤图上传） |
| 管理 | 商品/分类/订单/用户/卡密/优惠券/公告/教程/帮助/工单 全模块 CRUD |

### 1.3 技术栈

| 层 | 技术 | 说明 |
|---|---|---|
| 前台 | React 18 + Vite 6 + React Router 6 | 无 UI 组件库，手写 CSS；yy9 风格商品首页 |
| 管理端 | React 18 + Vite 6 | 独立 SPA，JWT 鉴权 |
| 后端 | Spring Boot 3.2.5 + Java 17 + MyBatis-Plus 3.5.7 | Spring Security + JJWT 0.12.3 |
| 数据库 | PostgreSQL 16 | Docker 容器 `nova-postgres`，宿主机端口 5433 |
| 缓存/会话 | 无状态 JWT | access_token 明文只返回一次，库内存 SHA-256 |
| 部署 | Docker + Docker Compose | nginx 同源反代，前端无跨域 |

---

## 2. 目录结构

```
gpt-shopping/
├── frontend/                  # 前台 SPA（端口 5174 / 容器内 nginx:80）
│   ├── src/
│   │   ├── api/               # client.js（统一出口）+ client.http.js（真实 HTTP）
│   │   ├── components/        # Layout / ProductCard / BrandIcon / Markdown / ui 等
│   │   ├── pages/             # 17 个页面（见 3.1）
│   │   ├── data/              # mock 数据（offers/articles/faqs/tutorials）
│   │   ├── utils/             # markdown.js / format.js
│   │   └── styles/index.css
│   └── public/products/       # 12 张 AI 生成的商品示意图
├── admin/                     # 管理端 SPA（端口 5175 / 容器内 nginx:80）
│   ├── src/
│   │   ├── api/client.js      # 管理端 API 客户端（自动带 JWT，401 跳登录）
│   │   ├── components/        # MarkdownEditor / ImageUploader / Ui
│   │   ├── pages/             # 12 个管理页（见 3.2）
│   │   └── styles/admin.css
├── backend/                   # Spring Boot 后端（端口 8080，容器内仅内网）
│   └── src/main/java/com/nova/shop/
│       ├── controller/        # 9 个 Controller
│       ├── service/           # 11 个 Service
│       ├── entity/            # 数据库实体
│       ├── mapper/            # MyBatis-Plus Mapper
│       ├── config/            # Security / Web / AdminInitializer
│       ├── security/          # JwtAuthFilter
│       ├── common/            # R 统一信封 / ErrorCode / ApiException
│       └── resources/application.yml
├── sql/                       # 建表 + 迁移 + 种子数据（见第 5 节）
├── deploy/                    # ★ Docker 一键部署配置（见 DEPLOYMENT.md）
│   ├── docker-compose.yml
│   ├── backend.Dockerfile / frontend.Dockerfile / admin.Dockerfile
│   ├── nginx/                 # frontend.conf / admin.conf
│   ├── .env.example
│   └── deploy.py              # 本机一键部署脚本
├── backend/API-CONTRACT.md    # 接口逐字段契约
├── PROJECT-HANDOFF.md         # 快速上手速览
├── PROJECT-DOCS.md            # 本文
└── DEPLOYMENT.md              # 部署操作文档
```

---

## 3. 前端模块

### 3.1 前台页面（frontend/src/pages）

| 页面 | 路由 | 职责 |
|---|---|---|
| Home | `/` | 首页，公告弹窗、FAQ 浮窗、商品推荐 |
| Offers | `/offers` | yy9 风格商品列表：左侧分类栏 + 搜索 + 品牌小图标卡片 |
| OfferDetail | `/offers/:slug` | 商品详情：规格选择（切规格即时变价）、多渠道报价、封面图 |
| Checkout | `/checkout` | 结算：优惠券、实付计算、支付方式、报价版本校验提示 |
| Order | `/order/:no` | 订单结果/支付发起/交付信息 |
| Query | `/query` | 按邮箱查订单（三 Tab） |
| Login | `/login` | 双栏登录/注册/找回密码（参考 tokyo112） |
| ForgotPassword / ResetPassword | `/forgot` `/reset` | 邮箱找回与重置 |
| TwoFactor | `/2fa` | TOTP 二次验证 |
| Account | `/account` | 用户中心 |
| Tickets | `/tickets` | 三 Tab 工单：提交工单 / 我的工单 / 查询工单 |
| Help / HelpDetail | `/help` `/help/:slug` | 帮助中心列表与正文（Markdown） |
| Tutorials / TutorialDetail | `/tutorials` `/tutorials/:slug` | 图文教程 |
| Announcements | `/announcements` | 公告列表（Markdown 正文） |

**关键组件**
- `Layout.jsx`：全局导航（图标 + 文字，公告纳入主导航）、公告弹窗、FAQ 浮窗。
- `ProductCard.jsx`：品牌小图标 + 名称 + 标签 + 到手价（yy9 风格）。
- `BrandIcon.jsx`：按商品名/分类推断 ChatGPT/Codex/Muse/Partner/Test 图标。
- `Markdown.jsx` + `utils/markdown.js`：先转义再解析，URL 白名单防 XSS。
- `api/client.http.js`：真实 HTTP 客户端；**默认同源相对路径**，由 nginx 反代。

### 3.2 管理端页面（admin/src/pages）

| 页面 | 路由 | 职责 |
|---|---|---|
| Login | `/login` | 管理员登录（验证码） |
| Dashboard | `/` | 概览 |
| Products | `/products` | 商品管理：中文化、改价、上下架、规格（variants）维护、图片 URL |
| Categories | `/categories` | 分类管理 |
| Orders | `/orders` | 订单管理 |
| Users | `/users` | 用户管理 |
| Codes | `/codes` | 卡密/兑换码管理 |
| Coupons | `/coupons` | 优惠券管理 |
| Articles | `/articles` | 帮助文章（Markdown 编辑器） |
| Tutorials | `/tutorials` | 图文教程（封面/步骤图上传） |
| Announcements | `/announcements` | 公告（Markdown + 粘贴图） |
| Tickets | `/tickets` | 工单查看/回复（不能关闭，用户专属） |

**关键组件**
- `MarkdownEditor.jsx`：工具栏 + 编辑/预览 + Ctrl+V 粘贴图上传。
- `ImageUploader.jsx`：拖拽/点击上传，缩略图 + 悬浮更换/移除，URL 只读不暴露后端路径。

---

## 4. 后端模块

### 4.1 Controller 清单

| Controller | 主要接口前缀 | 职责 |
|---|---|---|
| OfferController | `/api/v1/offers` `/api/v1/categories` | 商品列表/详情/分类（读 `v_offers` 视图） |
| AuthController | `/api/v1/auth/**` | 验证码、注册、登录、找回/重置、me、绑定邮箱 |
| OrderController | `/api/v1/orders/**` | 下单、查单、我的订单、交付 |
| PaymentController | `/api/v1/payments/**` | 支付配置、发起支付、回调 |
| ContentController | `/api/v1/articles` `/tutorials` `/announcements` | 帮助/教程/公告 |
| CouponController | `/api/v1/coupons/**` | 优惠券校验/领取 |
| TicketController | `/api/v1/tickets/**` | 工单提交/查询/回复/关闭/查看/附件上传 |
| UploadController | `/api/v1/upload/image` | 通用图片上传 |
| AdminController | `/admin/v1/**` | 全部管理接口（需 ADMIN 角色） |

### 4.2 Service 清单与职责

- `OfferService`：商品 DTO 组装，报价版本 = `max(payment_option.version, variant.version)`。
- `OrderService`：下单校验（价格/版本/库存/优惠券）、状态机推进。
- `PaymentCallbackService`：回调验签 + 幂等（idemKey）。
- `AuthService` / `CaptchaService`：JWT 签发、验证码（用后失效）。
- `AdminService`：管理端所有聚合逻辑（商品/工单/订单/用户…）；工单关闭硬限制。
- `VariantService`：规格保存（改价 version +1）。
- `ArticleService` / `ContentService`：内容发布（返回 `content_md`）。
- `CouponService`：优惠券最优匹配。

### 4.3 安全模型

- 无状态 JWT（`STATELESS`），`JwtAuthFilter` 前置解析。
- 放行：商品/分类/文章/教程/公告/工单/认证/支付回调/上传静态资源。
- `/admin/v1/**` 需 `ROLE_ADMIN`；其余需登录。
- 认证失败统一返回 JSON 信封（UNAUTHORIZED / ADMIN_REQUIRED）。
- CORS 已开启；容器化后前端同源反代，实际不依赖跨域。

---

## 5. 数据模型

### 5.1 核心表

| 表 | 说明 |
|---|---|
| `products` | 商品主数据（含 `image_url`、`status`） |
| `categories` | 分类 |
| `plans` | 套餐/方案 |
| `offers` | 报价主体（`orderable` 决定前台是否展示，`price_minor`、`version`） |
| `payment_options` | 支付渠道价格（每渠道 `price_minor`、`version`） |
| `offer_variants` | 可选规格（独立价格/库存/version） |
| `orders` | 订单（快照 `snapshot`、支付态、交付态两套状态机） |
| `order_status_logs` | 订单状态变更日志 |
| `users` / `captcha_codes` | 用户与验证码 |
| `articles` / `tutorials` / `announcements` | 内容（`content_md` / `steps_json`） |
| `coupons` / `user_coupons` | 优惠券 |
| `tickets` | 工单（`status`、`unread` 相关、`user_last_viewed_at`） |
| `ticket_replies` | 工单回复（`role` = admin/user） |
| `ticket_attachments` | 工单附件 |

**视图 `v_offers`**：聚合商品 + 分类 + 计划 + 报价 + 渠道价，供前台列表一次查询。

### 5.2 迁移脚本顺序（`sql/`）

```
schema.sql
 → migration-display-fields.sql
 → migration-add-activation-mode.sql
 → migration-auth-payment.sql
 → migration-yy9-features.sql
 → migration-tokyo-products.sql
 → migration-display-fields.sql   （重放，确保新商品字段进视图）
 → migration-ticket-replies.sql
 → seed-data.sql
```
全部按 `IF NOT EXISTS` / `ON CONFLICT DO NOTHING` 幂等编写，可重复执行。

### 5.3 金额与版本约定（业务铁律）

- 金额一律整数分（`*_minor`），19900 = ¥199.00，禁止浮点。
- 报价版本（`offer_version`）防「看到旧价下单」；改价时 version +1，下单后端校验。
- 订单支付态与交付态是两套独立状态机。
- `access_token` 明文只返回一次，库里只存 SHA-256。

---

## 6. 核心业务流程

### 6.1 下单与支付

```
选商品/规格 → 结算(算优惠券/实付/报价版本) → 创建订单(后端二次校验价格与版本)
 → 发起支付(模拟/支付宝沙箱) → 支付回调(验签+幂等) → 更新支付态
 → 自动交付(卡密/码)或进入人工工单 → 用户查看订单
```

### 6.2 工单闭环

```
用户提交工单(可关联订单+附件) → pending
 → 客服查看并回复 → processing（用户未读角标 +1）
 → 用户查看(角标清零) / 继续回复(role=user)
 → 用户关闭 → done
约束：仅用户可关闭工单；管理端不能关闭，只能回复/标记处理中；已关闭工单不可再回复。
```

### 6.3 内容发布

```
管理端 Markdown 编辑器（工具栏/粘贴图上传）→ 存 content_md / steps_json
 → 公开接口返回 content_md → 前台 Markdown 组件渲染（先转义 + URL 白名单）
```

---

## 7. 配置项速查

| 环境变量 | 默认 | 用途 |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://192.168.150.101:5433/nova_shop?stringtype=unspecified` | 数据库连接 |
| `DB_USER` / `DB_PASS` | `root` / `1234` | 数据库账号 |
| `JWT_SECRET` | dev 串 | JWT 签名（生产必改） |
| `JWT_EXPIRE_HOURS` | 168 | token 有效期 |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@nova.shop` / `<ADMIN_DEFAULT_PWD>` | 初始管理员 |
| `PAY_CALLBACK_SECRET` | `nova-demo-secret` | 支付回调验签 |
| `UPLOAD_DIR` / `UPLOAD_IMAGE_DIR` | `./uploads/tickets` / `./uploads/images` | 上传目录 |
| `VITE_API_BASE` | 空（同源） | 前端 API 基址 |
| `FRONT_PORT` / `ADMIN_PORT` | 5174 / 5175 | 对外端口 |

`application.yml` 中所有配置均支持环境变量覆盖，便于容器化。

---

## 8. 已知边界与说明

- **演示环境取舍**：查单令牌、模拟支付、忘记密码直接返回 reset_token 均为演示设计；生产需接入真实渠道与邮件服务，详见 `REAL-PAYMENT-GUIDE.md`。
- **支付超时**：`OrderExpirationScheduler` 每 30 秒扫描超时未支付订单自动关单（closed），归还库存；支付回调与模拟支付入口均校验 `expires_at`，超时订单不会被确认收款。
- **商品图**：12 张 AI 生成示意图位于 `frontend/public/products/`，非真实商品截图。
- **数据库外部管理**：`nova-postgres` 容器不由应用 compose 管，需单独保证运行（已设 `unless-stopped`）。
- **后端 jar 构建**：后端镜像基于本地打包的 jar；更新代码后需先 `mvn package` 再重新部署。

---

## 9. 相关文档索引

- 部署与运维：`DEPLOYMENT.md`
- 接口契约：`backend/API-CONTRACT.md`
- 真实支付接入指南（支付宝/微信/USDT）：`REAL-PAYMENT-GUIDE.md`
- 快速上手与历史截图：`PROJECT-HANDOFF.md`
- 建库教程：`sql/PostgreSQL-Docker部署教程.md`
- 开发日志：`.workbuddy/memory/2026-11-18.md`、`2026-11-19.md`
