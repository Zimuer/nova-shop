# Nova 数字商城 · 后端（Spring Boot 3 + MyBatis-Plus）

> 技术栈：**Spring Boot 3.2.5 + Java 17 + MyBatis-Plus 3.5.7 + PostgreSQL 16**
> 数据库：`vm nova-postgres:5433 / nova_shop / root:<DB_PASS>`（见 `../sql/PostgreSQL-Docker部署教程.md`）
> API 契约：`API-CONTRACT.md`；前端对接：`../frontend/src/api/client.http.js`

---

## 1. 快速启动

```bash
cd backend
mvn -DskipTests package
java -jar target/nova-shop-backend-0.1.0.jar
# 服务地址 http://127.0.0.1:8080
```

也可用环境变量覆盖数据库连接：

```bash
DB_URL="jdbc:postgresql://192.168.150.101:5433/nova_shop" \
DB_USER=root DB_PASS=<DB_PASS> \
PAY_CALLBACK_SECRET=your-secret \
java -jar target/nova-shop-backend-0.1.0.jar
```

验证：

```bash
curl http://127.0.0.1:8080/api/v1/offers
```

---

## 2. 数据库准备

虚拟机上已建好独立容器 `nova-postgres`（5433），并执行了：

1. `sql/schema.sql` — 14 张表 + `v_offers` 视图
2. `sql/migration-display-fields.sql` — 展示字段 + 重建视图
3. `sql/migration-add-activation-mode.sql` — 放行 activation 交付模式
4. `sql/seed-data.sql` — 4 分类 / 7 商品 / 24 卡密 / 25 篇文章

> 种子 SQL 由 `backend/tools/gen-seed-sql.mjs` 从前端 mock 数据自动生成，保证前后端数据一致。
> 数据变更后重新生成：`node backend/tools/export-seed.mjs && node backend/tools/gen-seed-sql.mjs`

---

## 3. 接口清单

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/v1/offers` | 商品列表（分类筛选 + 游标分页 + 分类计数） |
| GET | `/api/v1/offers/{slug}` | 商品详情（plan.slug 或 offer.id） |
| GET | `/api/v1/categories` | 分类列表（含商品数） |
| GET | `/api/v1/articles` | 帮助文章列表（分类筛选） |
| GET | `/api/v1/articles/{slug}` | 文章详情（结构化 blocks） |
| POST | `/api/v1/orders` | 创建订单（版本校验 + 快照 + token） |
| GET | `/api/v1/orders/{no}?t={token}` | 查询订单（token 鉴权） |
| POST | `/api/v1/orders/{no}/pay` | 演示：模拟支付成功 |
| POST | `/api/v1/orders/{no}/deliver` | 提交交付信息 / 领取卡密 |
| POST | `/api/v1/payments/notify/{method}` | 支付回调（验签 + 幂等 + 金额核对） |

所有响应统一信封 `{ data, request_id }` 或 `{ error: { code, message }, request_id }`，
错误码见 `API-CONTRACT.md`。

---

## 4. 核心实现（参考文档 §8.3 五个必须做对的点）

| 规则 | 落地位置 |
|---|---|
| ① 金额整数分 | 实体 `Long xxxMinor`，DB `BIGINT`，无浮点 |
| ② 报价版本号校验 | `OrderService.create()` 比对 `req.offerVersion` 与 `payment_options.version`，不一致 → `PRICE_CHANGED` |
| ③ 订单快照 | `product_snapshot_json` / `price_snapshot_json` / `order_items` 冻结商品与价格 |
| ④ 回调验签 + 幂等 + 金额核对 | `PaymentCallbackService.handle()` 四步，原始报文存 `payment_callbacks` |
| ⑤ 库存原子扣减 | `RedeemCodeMapper.lockOneAvailable()` 用 `SELECT ... FOR UPDATE SKIP LOCKED` |

双状态机：`order_status`（支付域）与 `delivery_status`（交付域）独立流转，
每次变更写 `order_status_logs`，`request_id` 与统一信封对齐。
订单访问凭据 `access_token` 明文只在创建响应返回一次，DB 只存 SHA-256。

---

## 5. 前端切换到真实后端

`frontend/src/api/client.js` 顶部把开关改为 `true`：

```js
export const USE_REAL_API = true
```

即可让所有页面走真实 API（组件零改动）。后端地址可用环境变量配置：

```bash
# frontend/.env.local
VITE_API_BASE=http://127.0.0.1:8080
```

真实客户端实现在 `frontend/src/api/client.http.js`，负责 camelCase ↔ snake_case 参数转换
和本地订单缓存。保持 `USE_REAL_API = false` 则继续用内存 mock（纯前端预览）。

---

## 6. 代码结构

```
src/main/java/com/nova/shop/
├── NovaShopApplication.java     启动类
├── common/                      统一信封 R、错误码、异常、request_id 过滤器
├── config/WebConfig.java        CORS
├── entity/                      数据库实体（含 v_offers 视图映射）
├── mapper/                      MyBatis-Plus Mapper + 自定义 SQL
├── dto/                         请求/响应 DTO
├── service/                     商品、文章、订单、支付回调服务
└── controller/                  REST 接口
```

## 7. 测试记录

端到端实测通过（2026-11-18）：

- 商品列表/详情/分类筛选、帮助中心：返回结构与前端 mock 完全一致
- 创建订单：错误版本 → `PRICE_CHANGED`；正确版本 → 快照/双状态/token 正确
- 订单查询：错误 token → `FORBIDDEN`；正确 token → 双状态正确
- 模拟支付 → 状态 `pending_payment/pending` → `paid/processing`
- 四种交付：stock 原子取卡（重复领取幂等）、voucher 下载链接、activation 账号开通、manual 工单
- 支付回调：正确签名成功、重复回调忽略、错误签名 `SIGN_INVALID`、金额不符 `AMOUNT_MISMATCH`
