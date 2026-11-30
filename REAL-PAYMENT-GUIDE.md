# Nova 数字商城 · 真实支付接入指南

> 更新日期：2026-11-20
> 本文说明：当前项目是**演示支付闭环**，如何一步步切换到真实收款。
> 前置阅读：`PROJECT-DOCS.md`（架构）、`DEPLOYMENT.md`（部署与更新）。

---

## 0. 先看现状：哪些已经写好、哪些是占位

项目用统一的网关接口 `PaymentGateway`（`backend/.../payment/`），订单服务只依赖接口，按支付方式选择实现：

| 网关类 | 当前状态 | 接真实支付要做什么 |
|---|---|---|
| `AlipayGateway` | **RSA2 签名、电脑网站支付、回调验签均已实现**；未配密钥时自动降级 mock | 只需填商户密钥 + 公网回调地址（最省事，建议先接它） |
| `WechatGateway` | 仅占位（判断有没有 `app-id/mch-id`，未接入 V3 SDK） | 引 `wechatpay-java` SDK，实现 Native 下单 + 平台证书验签 |
| `UsdtGateway` | 只展示收款地址，链上到账靠人工/回调 | 接区块链节点或第三方 API 做到账监听与归集 |
| `MockGateway` | 演示用：假二维码 + HMAC 验签 | 上线后从可选渠道中移除 |

支付回调 `PaymentCallbackService.handle()` 的四步骨架（验签 → 幂等去重 → 金额核对 → 状态流转）**已经是生产级设计**，原始报文无条件落库 `payment_callbacks`，切换渠道时主要替换验签实现。

> 结论：**支付宝是"填配置即可跑"的半成品；微信、USDT 是"要写代码"的占位。**

---

## 1. 通用前置条件（三种渠道都要）

1. **企业主体资质**：营业执照、法人实名认证。个人主体基本无法开通支付宝/微信的网站收款。
2. **备案域名 + HTTPS**：支付渠道的异步回调（`notify_url`）必须是**公网可访问**的 HTTPS 地址，局域网 IP `192.168.150.101` 收不到回调。
   - 给虚拟机上的服务配一个域名并做反向代理到 `5174`；
   - 或用内网穿透（ngrok / cpolar / 花生壳）临时暴露 `http://<域名>/api/v1/payments/notify/*`。
3. **回调地址配置**：`application.yml` 的 `pay.notify-base-url` 当前为空，必须设为公网基址，例如 `https://pay.yourdomain.com`。
4. **前端切换**：
   - `frontend/src/pages/Order.jsx` 里"模拟支付成功（演示）"按钮改为跳转 `payment.checkout_url` 或显示真实二维码；
   - 去掉 `demo-qr` 占位逻辑（`Order.jsx` 中 `if (p && p.demo && !p.checkout_url)` 分支）；
   - `Checkout.jsx` 底部"演示环境不会发起真实支付"的提示文案改掉。
5. **安全**：密钥只通过环境变量注入，不写进代码/文档/镜像；回调接口按渠道官方 IP 段加白名单（可选加固）。

---

## 2. 渠道 A：支付宝（推荐先接）

### 2.1 开通步骤
1. 登录 [支付宝开放平台](https://open.alipay.com)，创建企业应用。
2. 签约产品：**电脑网站支付**（`alipay.trade.page.pay`，对应已实现的 `create()`）或当面付。
3. 生成应用密钥对，上传应用公钥，拿到**支付宝公钥**；保存 `APP_ID`、应用私钥、支付宝公钥。
4. 沙箱环境（开发测试）：用 [支付宝沙箱](https://openapi-sandbox.dl.alipaydev.com) 的买家账号付款，不产生真实资金。

### 2.2 配置（`.env` 或容器环境变量）
```
ALIPAY_APP_ID=2021000000000000
ALIPAY_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----"
ALIPAY_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\nMIIB...\n-----END PUBLIC KEY-----"
ALIPAY_SANDBOX=true          # 测试用 true，生产改 false
PAY_NOTIFY_BASE_URL=https://pay.yourdomain.com
PAY_CALLBACK_SECRET=换成强随机串
```
> 密钥含换行，放进 `.env` 时注意转义；也可改用文件挂载，把文件内容读进环境变量。

### 2.3 代码改动
基本无需改代码。`AlipayGateway` 已实现：
- `create()`：RSA2 签名、`alipay.trade.page.pay`、生成 `checkout_url`；
- `verify()`：用 `ALIPAY_PUBLIC_KEY` 做 SHA256withRSA 验签（未配公钥时降级 HMAC 演示）。

只需确认 `PaymentContext` 里的 `notifyUrl/returnUrl` 传入真实的公网地址——当前 `OrderService.createPaymentViaGateway()` 传的是空串，改为：
```java
.notifyUrl(payNotifyBaseUrl + "/api/v1/payments/notify/alipay")
.returnUrl(payNotifyBaseUrl + "/order/返回订单页")
```
（`payNotifyBaseUrl` 用 `@Value("${pay.notify-base-url:}")` 注入。）

### 2.4 验证清单
- 沙箱下单 → 跳转支付宝收银台 → 沙箱付款 → 回调 `/notify/alipay` → 订单变 `paid`；
- 重复回调只处理一次（`duplicate_ignored`）；
- 篡改金额/签名被拒绝（`AMOUNT_MISMATCH` / `SIGN_INVALID`）；
- `payment_callbacks` 表能查到原始报文且 `verified=true`。

---

## 3. 渠道 B：微信支付（需要写代码）

### 3.1 开通步骤
1. 微信商户平台开通 **Native 支付**（扫码），拿 `mch-id`、APIv3 密钥、商户证书序列号、平台证书。
2. 配置 APIv3 回调地址（公网 HTTPS）。

### 3.2 需要实现的改动
`WechatGateway` 目前是占位。需要：
1. `pom.xml` 增加依赖：
   ```xml
   <dependency>
     <groupId>com.github.wechatpay-apiv3</groupId>
     <artifactId>wechatpay-java</artifactId>
     <version>0.2.12</version>
   </dependency>
   ```
2. `create()`：用 `NativePay` 预下单，拿 `code_url` 生成二维码返回给前端（`PaymentResult.qr_code_url`）。
3. `verify()`：用平台证书验证回调头 `Wechatpay-Signature`，并解密 `resource` 密文（APIv3 密钥 AES-256-GCM）。
4. `application.yml` 补齐 `api-v3-key`、证书序列号、平台证书路径等配置。

工作量约 1~2 天（含证书调试）。

---

## 4. 渠道 C：USDT（链上收款，另一套逻辑）

`UsdtGateway` 只在 `PaymentResult` 里返回收款地址和金额。真实到账需要：
1. 选择链（TRC20 / BEP20）并生成或绑定收款地址；
2. 接区块链节点 API（TronGrid / Etherscan / 自建节点）监听入账交易，按地址+金额匹配订单；
3. 达到确认数后调用回调把订单置为 `paid`，并做归集（把 USDT 转到冷钱包）；
4. 处理多链、手续费、汇率波动、错付/少付的人工对账。

这部分与卡片支付流程差异大，建议单独排期。

---

## 5. 切换后必须补强的三件事

1. **主动查单**：渠道回调可能丢失。上线后要加定时任务，对 `pending_payment` 且临近 `expires_at` 的订单，调用渠道"查询订单"接口核实，避免用户付了钱订单却被关单。
2. **退款走渠道接口**：目前管理端"退款"只把订单改 `refunded`，不发真实退款。生产要调用支付宝/微信的退款 API，并保存退款流水。
3. **超时关单已实现**：`OrderExpirationScheduler` 每 30 秒扫描超时订单自动关单（状态 `closed`、支付单 `expired`、归还库存）。**支付回调和模拟支付入口都会校验 `expires_at`，超时订单不会被确认收款**——这与真实支付是配套的，无需再改。

---

## 6. 上线前检查清单

- [ ] 企业资质与渠道签约完成
- [ ] 备案域名 + HTTPS 可用，回调地址公网可达
- [ ] 密钥通过环境变量注入，未进代码库/镜像/文档
- [ ] 支付宝沙箱全流程跑通（下单→付款→回调→交付）
- [ ] 幂等、篡改签名/金额、重复回调的异常用例验证通过
- [ ] 前端去掉模拟支付按钮与演示文案
- [ ] `PAY_CALLBACK_SECRET` 等默认演示密钥全部替换
- [ ] 主动查单与真实退款接口接入（或明确暂缓的人工流程）
- [ ] `pay.notify-base-url` 设为生产域名

---

## 7. 相关文档

- 项目详细文档：`PROJECT-DOCS.md`
- 部署与更新：`DEPLOYMENT.md`
- 接口契约：`backend/API-CONTRACT.md`
