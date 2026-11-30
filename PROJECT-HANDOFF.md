# Nova 数字商城 · 项目交接速览

> 生成时间：2026-11-18 15:45 ｜ 用途：明天重新设计项目文档时快速上手，先读这一页即可。
> 注意：`docs/README.md` 是**另一个项目**（hm-insurance / agent-service）的学习文档，不是本项目的说明。

---

## 1. 项目一句话

虚拟商品自动发卡商城：前台浏览商品 → 注册/登录 → 下单 → 支付 → 自动交付（卡密/兑换码/账号/人工工单），配套管理后台与工单附件上传。当前前后端已通过真实 API 联通。

| 层 | 技术 | 代码位置 |
|---|---|---|
| 前台 | React 18 + Vite 6 + React Router 6（无 UI 组件库，手写 CSS） | `frontend/src/` |
| 管理端 | React 18 + Vite 6 | `admin/src/` |
| 后端 | Spring Boot 3.2.5 + Java 17 + MyBatis-Plus 3.5.7 | `backend/src/main/java/com/nova/shop/` |
| 数据库 | PostgreSQL 16（Docker，虚拟机上，端口 5433） | `sql/`（schema + migration + seed） |
| 上传 | 本地目录 `./uploads/tickets/{工单ID}/` | 项目根 `uploads/` |

---

## 2. 启动与访问链接

### 2.1 启动顺序

```bash
# ① 数据库：虚拟机上的 Docker 容器（已设 unless-stopped，一般开机自启）
ssh root@192.168.150.101
docker start nova-postgres        # 若未运行
docker exec nova-postgres pg_isready -U root -d nova_shop

# ② 后端（本机 Git Bash）
cd D:/Code/gpt-shopping/backend
mvn -q -DskipTests package
java -jar target/nova-shop-backend-0.1.0.jar     # 监听 8080

# ③ 前台（本机 Git Bash）
cd D:/Code/gpt-shopping/frontend
npm run dev                                       # 监听 5174

# ④ 管理端（需要时再开）
cd D:/Code/gpt-shopping/admin
npm run dev                                       # 监听 5175
```

后端就绪判断：`curl http://127.0.0.1:8080/api/v1/announcements` 返回 200。

### 2.2 常用链接

| 用途 | 地址 |
|---|---|
| 前台首页 | http://127.0.0.1:5174/ |
| 登录 / 注册 / 找回密码 | http://127.0.0.1:5174/login |
| 在售商品 | http://127.0.0.1:5174/offers |
| 查订单 | http://127.0.0.1:5174/query |
| 提交工单 | http://127.0.0.1:5174/tickets |
| 管理端 | http://127.0.0.1:5175/ |
| 后端接口根 | http://127.0.0.1:8080/api/v1/ |
| 接口冒烟 | http://127.0.0.1:8080/api/v1/offers |
| 工单附件静态访问 | http://127.0.0.1:8080/uploads/tickets/{工单ID}/{文件名} |

### 2.3 账号与配置

| 项 | 值 |
|---|---|
| 管理账号 | `admin@nova.shop` / `<ADMIN_DEFAULT_PWD>`（`application.yml` 中 `app.admin`，可用 `ADMIN_EMAIL`/`ADMIN_PASSWORD` 覆盖） |
| 前台测试邮箱 | `ui5test593@example.com`（已有订单，工单页测试用） |
| 支付回调密钥 | `nova-demo-secret`（`PAY_CALLBACK_SECRET` 可覆盖） |
| JWT 密钥 | `nova-shop-dev-secret-key-change-me-please-32bytes`（`JWT_SECRET` 可覆盖） |
| 真实 API 开关 | `frontend/src/api/client.js` 顶部 `USE_REAL_API = true`（当前已开）；`VITE_API_BASE` 可改后端地址 |
| 上传目录 | `UPLOAD_DIR` 默认 `./uploads/tickets`（相对于后端工作目录） |

前端调用链：`client.js`（统一出口）→ `client.http.js`（真实 HTTP，含 camelCase/snake_case 转换）；设为 `false` 则走内存 mock。

---

## 3. Docker / 数据库

- 宿主机：`root@192.168.150.101`（CentOS 7，Docker 26.1.4）
- 容器：`nova-postgres`（postgres:16.14），**独立端口 5433**；5432 是别的项目的 `hm-postgres`，不要动
- 库 / 用户：`nova_shop` / `root:<DB_PASS>`；数据卷 `nova_pgdata`；`--restart unless-stopped`
- 连接串：`postgresql://root:<DB_PASS>@192.168.150.101:5433/nova_shop`
- JDBC：`jdbc:postgresql://192.168.150.101:5433/nova_shop?stringtype=unspecified`

```bash
# 创建容器（仅在容器丢失时执行，切勿对已有数据重复建库）
docker run -d --name nova-postgres --restart unless-stopped \
  -e POSTGRES_USER=root -e POSTGRES_PASSWORD=<DB_PASS> -e POSTGRES_DB=nova_shop \
  -e TZ=Asia/Shanghai -p 5433:5432 -v nova_pgdata:/var/lib/postgresql/data postgres:16

# 常用运维
docker start|stop|restart nova-postgres
docker logs -f nova-postgres
docker exec -it nova-postgres psql -U root -d nova_shop
docker exec nova-postgres pg_dump -U root nova_shop > nova_shop.sql   # 备份
```

建表/迁移脚本按顺序在 `sql/` 下：`schema.sql` → `migration-display-fields.sql` → `migration-add-activation-mode.sql` → `migration-auth-payment.sql` → `migration-yy9-features.sql` → `migration-tokyo-products.sql` → `migration-display-fields.sql`（重放一次，确保新增商品字段进入视图）→ `migration-ticket-replies.sql` → `seed-data.sql`（14+ 张表 + 视图 `v_offers`）。详细步骤见 `sql/PostgreSQL-Docker部署教程.md`。所有脚本均按幂等方式编写，可重复执行。

> 手动 `docker stop` 会取消开机自启，下次需手动 `docker start`。本项目已停止本机开发进程，但**未停止**虚拟机上的数据库容器。

---

## 4. 明天重新设计文档时的入手点

1. **先读本文件 + `backend/API-CONTRACT.md`**（接口契约、错误码、8.7 附件上传）。
2. **还原今天做了什么**：`.workbuddy/memory/2026-11-18.md` 按时间记录了导航、登录页、工单页三次改造与踩坑。
3. **现成截图**（`C:\Users\Zimuer\.workbuddy\clipboard-images\`）可直接放进新文档：
   - `frontend-nav-clean.png` — 导航排版与图标
   - `frontend-login-after.png` — 登录双栏
   - `ticket-page-after.png` / `ticket-page-upload.png` — 工单页默认态 / 附件预览态
   - `tokyo112-login.png` / `yy9-ticket.png` — 两个参考站点原图
4. **关键实现位置**：
   - 导航与公告：`frontend/src/components/Layout.jsx` + `index.css` 的 `.main-nav`
   - 登录：`frontend/src/pages/Login.jsx` + `.auth-split/.auth-form/.auth-promo`
   - 工单：`frontend/src/pages/Tickets.jsx` + `.tk-*`（拖拽上传、缩略图、右侧确认卡）
   - 附件接口：`backend/.../controller/TicketController.java`、`TicketAttachment` 实体/Mapper
5. **业务铁律**：金额一律整数分（`*_minor`，19900 = ¥199.00，禁止浮点）；报价版本号防旧价下单；订单支付态与交付态两套状态机；`access_token` 明文只返回一次，库里只存 SHA-256。

---

## 5. 进程管理（本次已执行）

今天收尾时停掉了三个本地开发进程：

| 端口 | 进程 | 说明 |
|---|---|---|
| 5174 | `node ... vite --host 0.0.0.0` | 本项目前台（PID 40804） |
| 8080 | `java -jar nova-shop-backend-0.1.0.jar` | 本项目后端（PID 40972） |
| 5173 | `node ... vite`（hm-insurance 项目） | 另一个项目的 dev server（PID 6424） |

重新启动按 §2.1 执行即可；`netstat -ano | grep LISTENING` 可确认端口是否释放。端口 80 是 Windows 系统进程，不在停止范围内。
