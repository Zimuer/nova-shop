# Nova 数字商城 · 部署操作文档

> ⚠️ **2026-11-30 起部署到新服务器 `<SERVER_IP>`，请以《部署执行记录-<SERVER_IP>.md》为准。** 本文中的 `192.168.150.101` 为历史环境，仅作参考。

> 更新日期：2026-11-20 ｜ 目标环境：CentOS 7 虚拟机 `192.168.150.101`（Docker 26.1.4 + Compose v2.27.1）
> 本文假设数据库 `nova-postgres`（端口 5433）已按 `sql/PostgreSQL-Docker部署教程.md` 建好并运行。
> 项目架构说明见 `PROJECT-DOCS.md`。

> ⭐ **下次改完代码不知道怎么操作？直接看第 4 节《日常更新操作手册》**：里面有可复制的完整命令、上传到 Linux 的地址、登录方式和重启方法。

---

## 0. 部署架构一览

```
用户浏览器
   │  http://192.168.150.101:5174       http://192.168.150.101:5175
   ▼                                      ▼
┌────────────────────┐          ┌────────────────────┐
│ nova-frontend:80   │          │ nova-admin:80      │
│ (nginx + 前台SPA)  │          │ (nginx + 管理SPA)  │
└─────────┬──────────┘          └─────────┬──────────┘
          │ /api /uploads                 │ /api /admin /uploads
          └────────────┬──────────────────┘
                       ▼
            ┌────────────────────┐
            │ nova-backend:8080  │  （仅内网，不暴露公网）
            │ Spring Boot jar    │
            └─────────┬──────────┘
                      │ JDBC 192.168.150.101:5433
                      ▼
            ┌────────────────────┐
            │ nova-postgres:5432 │  （独立容器，非本 compose 管理）
            │ 数据库 nova_shop    │
            └────────────────────┘

上传文件持久化：/opt/nova-shop/deploy/uploads → 容器 /app/uploads
```

**关键设计**：前端与管理端走**同源相对路径**，由 nginx 反代 API 到后端，因此：
- 后端 8080 端口无需暴露到公网；
- 浏览器无跨域（CORS）问题；
- 用户只需访问 5174 / 5175 两个端口。

---

## 1. 一键部署（本机 → 虚拟机）

### 1.1 前置条件

- 本机：Python 3 + `pip install paramiko`、JDK 17 + Maven（`mvn` 可用）。
- 虚拟机：Docker + Compose 已安装；`nova-postgres` 容器运行中；数据库已建表。
- 已配置虚拟机 root 密码（脚本通过环境变量或参数传入）。

### 1.2 执行

在本机项目根目录执行：

```bash
cd D:/Code/gpt-shopping

# 方式 A：从环境变量读密码（推荐，密码不落命令行历史）
set VM_PASS=你的虚拟机密码        # Windows CMD
# 或 Git Bash: export VM_PASS=你的虚拟机密码

python deploy/deploy.py

# 方式 B：命令行直接传密码
python deploy/deploy.py --password 你的虚拟机密码
```

脚本会自动完成：

1. 本地 `mvn package` 构建后端 jar；
2. 打包项目源码（排除 `node_modules`/`.git` 等，保留 jar）为 tar.gz；
3. SFTP 上传到虚拟机 `/opt/nova-shop/` 并解压；
4. 首次自动从 `.env.example` 生成 `.env`；
5. 迁移本机 `uploads/` 下的历史图片到虚拟机（路径分隔符已自动转换）；
6. 远端 `docker compose up -d --build`，构建三端镜像并启动；
7. 等待就绪并打印访问地址。

### 1.3 常用参数

| 参数 | 作用 |
|---|---|
| `--skip-build` | 跳过本地 mvn 构建（jar 已是最新时用，更快） |
| `--password xxx` | 指定虚拟机密码（默认读 `VM_PASS` 环境变量） |
| `--no-upload-imgs` | 不迁移本地历史上传图片 |

### 1.4 部署完成验证

```bash
# 在虚拟机上执行
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5174/           # 期望 200
curl -s http://127.0.0.1:5174/api/v1/categories | head -c 200              # 期望 JSON
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5175/            # 期望 200
docker ps --filter name=nova-                                               # 三个 nova-* 容器 Up
```

浏览器访问：
- 前台：http://192.168.150.101:5174/
- 管理端：http://192.168.150.101:5175/ （管理员 `admin@nova.shop` / `1234`）

---

## 2. 手动部署（不使用脚本）

适合已有源码在虚拟机上的场景。

```bash
# 1) 把项目放到虚拟机 /opt/nova-shop（略，可用 scp / sftp）

# 2) 首次准备配置
cd /opt/nova-shop/deploy
cp .env.example .env
vi .env                       # 按需修改密码/端口/DB 地址

# 3) 构建并启动
docker compose --env-file .env up -d --build

# 4) 查看状态
docker compose ps
docker compose logs -f backend
```

---

## 3. 日常运维

所有命令在虚拟机 `/opt/nova-shop/deploy` 目录执行。

```bash
# 查看状态
docker compose ps

# 查看日志
docker compose logs -f backend       # 后端
docker compose logs -f frontend      # 前台 nginx
docker compose logs -f admin         # 管理端 nginx

# 重启 / 停止 / 启动
docker compose restart
docker compose stop
docker compose start

# 只重建某一个服务（改了前端代码后）
docker compose up -d --build frontend

# 进入后端容器排查
docker exec -it nova-backend sh

# 查看后端实时日志（应用日志）
docker exec nova-backend sh -c 'find / -name "*.log" 2>/dev/null | head'
```

> 提示：容器均设置 `restart: unless-stopped`，虚拟机重启后会自动拉起。
> 数据库容器 `nova-postgres` 需单独保证运行：`docker start nova-postgres`（已设自启）。

---

## 4. 日常更新操作手册（下次改代码照着做）⭐

> 这一节是重点。下次你改完代码，**只需要按下面对应场景照抄命令即可**。
> 下文所有"上传地址"指的都是虚拟机 `192.168.150.101` 上的目录。

### 4.0 先记住这几个地址（上传目标 / 登录方式）

**上传到 Linux 虚拟机 `192.168.150.101` 的目录对照表：**

| 内容 | 本机（Windows） | 虚拟机（Linux）上传地址 |
|---|---|---|
| 项目根目录 | `D:/Code/gpt-shopping` | `/opt/nova-shop` |
| Compose 配置目录 | `deploy/` | `/opt/nova-shop/deploy` |
| 前台源码 | `frontend/` | `/opt/nova-shop/frontend` |
| 管理端源码 | `admin/` | `/opt/nova-shop/admin` |
| 后端 jar | `backend/target/nova-shop-backend-0.1.0.jar` | `/opt/nova-shop/backend/target/nova-shop-backend-0.1.0.jar` |
| 上传的图片/附件 | `uploads/` | `/opt/nova-shop/deploy/uploads` |
| 环境配置 | `deploy/.env.example` | `/opt/nova-shop/deploy/.env` |

**登录虚拟机**（本机 Git Bash 或 CMD 执行，然后输入密码 `123321`）：

```bash
ssh root@192.168.150.101
```

> 不想每次输密码，可配置 SSH 免密：`ssh-keygen` 后 `ssh-copy-id root@192.168.150.101`（可选）。

---

### 4.1 最省事：一条命令全量更新（推荐，前端+后端都不用管）

在本机项目根目录 `D:/Code/gpt-shopping` 执行：

```bash
cd D:/Code/gpt-shopping
python deploy/deploy.py
```

它会自动完成：**本地打 jar → 打包全部源码 → SFTP 上传到 `/opt/nova-shop/` → 重建并重启三个容器 → 验证**。

只想改了前端/管理端、没动后端 Java 时，加参数跳过耗时的 jar 打包：

```bash
python deploy/deploy.py --skip-build
```

常用参数：`--password xxx`（不设 `VM_PASS` 时直接传密码）、`--no-upload-imgs`（不迁移本地图片）。

---

### 4.2 只改了前端 / 管理端（最快，不用碰后端）

**第 1 步：本机上传改动的源码到虚拟机**（Git Bash；如路径报错可改用 `/d/Code/gpt-shopping/...`）：

```bash
# 更新前台
scp -r D:/Code/gpt-shopping/frontend/src root@192.168.150.101:/opt/nova-shop/frontend/

# 或更新管理端
scp -r D:/Code/gpt-shopping/admin/src root@192.168.150.101:/opt/nova-shop/admin/
```

**第 2 步：SSH 登录虚拟机，只重建对应容器**（前端/管理端镜像内部会自动 `npm run build`）：

```bash
ssh root@192.168.150.101
cd /opt/nova-shop/deploy
docker compose up -d --build frontend    # 管理端改成 admin
docker compose ps                        # 确认状态为 Up
```

---

### 4.3 只改了后端 Java 代码（必须先本地打 jar）

后端镜像用的是**本地打包的 jar**（不是容器内编译），所以流程是"本地打包 → 上传 jar → 重建 backend"：

```bash
# 本机：重新打包 jar
cd D:/Code/gpt-shopping
mvn -f backend/pom.xml -q -DskipTests package

# 上传 jar 到虚拟机同名路径
scp backend/target/nova-shop-backend-0.1.0.jar root@192.168.150.101:/opt/nova-shop/backend/target/
```

```bash
# SSH 登录虚拟机后重建后端
ssh root@192.168.150.101
cd /opt/nova-shop/deploy
docker compose up -d --build backend
docker compose logs -f backend       # 看启动日志，Ctrl+C 退出
```

> 如果还想把数据库结构改动（新增 SQL 迁移）同步上去，见 `sql/` 目录对应迁移脚本，在虚拟机执行：
> `docker exec -i nova-postgres psql -U root -d nova_shop < 你的脚本.sql`

---

### 4.4 只是重启 / 停止 / 启动（没改代码）

```bash
ssh root@192.168.150.101
cd /opt/nova-shop/deploy

docker compose restart              # 重启全部三个服务
docker compose restart backend      # 只重启某一个（backend/frontend/admin）
docker compose stop                 # 停止全部
docker compose start                # 启动全部
docker compose ps                   # 查看运行状态
```

> 三个容器都设了 `restart: unless-stopped`，虚拟机重启后会自动拉起。
> 数据库 `nova-postgres` **不由本 compose 管理**：若开机后没起来，执行 `docker start nova-postgres`。

---

### 4.5 只改了配置（`.env`）或端口

```bash
ssh root@192.168.150.101
cd /opt/nova-shop/deploy
vi .env                                          # 改完后
docker compose --env-file .env up -d             # 重建使配置生效
```

---

### 4.6 更新完怎么验证

```bash
# 虚拟机上自检
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5174/                       # 期望 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5174/api/v1/categories      # 期望 200
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5175/                       # 期望 200
docker compose -f /opt/nova-shop/deploy/docker-compose.yml ps                         # 三个 nova-* 都 Up
```

本机浏览器打开：
- 前台：http://192.168.150.101:5174/
- 管理端：http://192.168.150.101:5175/

> **改了页面没生效？** 先浏览器 `Ctrl+F5` 强刷（nginx 静态资源有缓存）；再确认容器确实重建成功（`docker compose ps` 看 STATUS 是刚启动的），必要时执行 `docker compose restart frontend`。

---

### 4.7 一张速查表

| 我改了什么 | 用哪条命令 |
|---|---|
| 前端 / 管理端 + 后端都改了 | 本机 `python deploy/deploy.py` |
| 只改前端/管理端，想跳过打包 | 本机 `python deploy/deploy.py --skip-build` |
| 只改前端一个文件 | `scp` 上传后，虚拟机 `docker compose up -d --build frontend` |
| 只改后端 Java | 本机 `mvn package` + `scp` jar 后，虚拟机 `docker compose up -d --build backend` |
| 只改 `.env` 配置 | 虚拟机 `vi .env` 后 `docker compose --env-file .env up -d` |
| 什么都没改，就是想重启 | 虚拟机 `cd /opt/nova-shop/deploy && docker compose restart` |

---

## 5. 配置管理

配置文件：`/opt/nova-shop/deploy/.env`（首次由 `.env.example` 复制）。

| 变量 | 默认 | 说明 |
|---|---|---|
| `FRONT_PORT` | 5174 | 前台对外端口 |
| `ADMIN_PORT` | 5175 | 管理端对外端口 |
| `VITE_API_BASE` | 空 | 前端 API 基址，留空=同源反代（推荐） |
| `DB_URL` | `jdbc:postgresql://192.168.150.101:5433/nova_shop?stringtype=unspecified` | 数据库连接 |
| `DB_USER` / `DB_PASS` | root / <DB_PASS> | 数据库账号 |
| `JWT_SECRET` | dev 串 | **生产务必改为 32 位以上随机串** |
| `JWT_EXPIRE_HOURS` | 168 | token 有效期（小时） |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | admin@nova.shop / <ADMIN_DEFAULT_PWD> | 初始管理员（首次启动创建；当前密码已设为 1234） |
| `PAY_CALLBACK_SECRET` | nova-demo-secret | 支付回调验签密钥 |
| `SPRING_PROFILES_ACTIVE` | prod | Spring 环境 |
| `ORDER_CLOSE_SCAN_MS` | 30000 | 支付超时关单扫描周期（毫秒） |
| `ORDER_CLOSE_BATCH_SIZE` | 200 | 每轮最多关闭订单数 |

修改 `.env` 后需重启生效：

```bash
cd /opt/nova-shop/deploy && docker compose --env-file .env up -d
```

> 注意：修改管理员密码不会覆盖库中已有账号，需用新账号或到数据库更新。

---

## 6. 数据备份与恢复

### 6.1 数据库备份

```bash
# 全库备份（在虚拟机执行）
docker exec nova-postgres pg_dump -U root nova_shop > /root/nova_shop_$(date +%F).sql

# 下载到本机（本机 Git Bash）
scp root@192.168.150.101:/root/nova_shop_2026-11-20.sql .
```

### 6.2 数据库恢复

```bash
# 上传 SQL 到虚拟机后
docker exec -i nova-postgres psql -U root -d nova_shop < /root/nova_shop_2026-11-20.sql
```

### 6.3 上传文件备份

```bash
# 打包上传目录（图片/附件）
cd /opt/nova-shop/deploy
tar czf /root/nova_uploads_$(date +%F).tar.gz uploads/
```

> 建议把数据库备份与 uploads 备份一起做，二者需时间点一致。

---

## 7. 故障排查

| 现象 | 可能原因 | 处理 |
|---|---|---|
| 前台打开但接口 502 | 后端容器未起或未就绪 | `docker logs nova-backend` 看启动异常；`docker compose restart backend` |
| 图片 404 / 500 | uploads 目录结构错或权限问题 | 检查 `docker exec nova-backend ls /app/uploads/images/2026/11/`；确认宿主机 `/opt/nova-shop/deploy/uploads` 结构为 `images/2026/11/...` |
| 管理端登录跳登录页循环 | 401 未带 token | 确认访问的是 5175；清浏览器 localStorage 的 `nova_admin_token` |
| 改价后前台价格不变 | jar 未更新 / 缓存 | 重新 `mvn package` + `docker compose up -d --build backend`；浏览器强刷 |
| 数据库连不上 | nova-postgres 未运行 | `docker start nova-postgres`；核对 `.env` 的 `DB_URL` |
| 端口被占用 | 5174/5175 被其他程序占用 | 修改 `.env` 的 `FRONT_PORT`/`ADMIN_PORT` 后重启 |
| `version is obsolete` 警告 | compose v3 字段提示 | 可忽略，不影响运行；如需消除可删除 compose 顶部 `version` 行 |

### 7.1 快速自检命令

```bash
cd /opt/nova-shop/deploy
docker compose ps                                        # 容器状态
docker exec nova-backend curl -s http://127.0.0.1:8080/api/v1/categories  # 后端自检
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5174/api/v1/offers        # 反代自检
docker exec nova-postgres pg_isready -U root -d nova_shop                           # 数据库自检
```

---

## 8. 端口与访问速查

| 服务 | 宿主机端口 | 容器端口 | 访问地址 |
|---|---|---|---|
| 前台 | 5174 | 80 | http://192.168.150.101:5174/ |
| 管理端 | 5175 | 80 | http://192.168.150.101:5175/ |
| 后端 | 不暴露（仅内网 8080） | 8080 | 经 5174 `/api` 或 5175 `/api`、`/admin` 反代 |
| 数据库 | 5433 | 5432 | `jdbc:postgresql://192.168.150.101:5433/nova_shop` |

> 同机其他项目占用：80（chatbot-frontend）、3000（attu）、5432（hm-postgres）、8000、9000/9001、19530 等，**本项目未使用这些端口**，互不冲突。

---

## 9. 相关文档

- 项目详细文档：`PROJECT-DOCS.md`
- 快速上手：`PROJECT-HANDOFF.md`
- 接口契约：`backend/API-CONTRACT.md`
- 建库教程：`sql/PostgreSQL-Docker部署教程.md`
