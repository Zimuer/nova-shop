# PostgreSQL 16 Docker 部署教程（虚拟机 192.168.150.101）

> 本项目前端用 mock 数据，后端落地需要真实数据库。本文档记录如何**在虚拟机上通过 Docker
> 创建一个独立的 PostgreSQL 16 容器**（满足 15+），执行本项目的 `schema.sql` 建表，
> 并从本机验证连接。
>
> **实际环境**：虚拟机 `root@192.168.150.101`（CentOS 7，Docker 26.1.4）。
> 虚拟机上另有一个 `hm-postgres`（postgres:16）占用 5432，属于其他项目，
> 本教程**不复用、不改动**它，而是在 **5433** 新建独立容器，互不干扰。

---

## 0. 最终成果（已全部实测通过）

| 项目 | 值 |
|---|---|
| 主机 | `192.168.150.101` |
| 端口 | `5433`（5432 已被其他项目的 `hm-postgres` 占用） |
| 数据库 | `nova_shop` |
| 用户 / 密码 | `root` / `1234`（超级用户） |
| PostgreSQL 版本 | 16.14（满足 15+） |
| 容器名 | `nova-postgres`（本次新建） |
| 数据卷 | `nova_pgdata`（容器删除后数据仍保留） |
| 开机自启 | 容器 `restart=unless-stopped` + Docker 服务 `enabled` |
| 建表结果 | 14 张表 + 1 个视图 `v_offers` + 42 个索引 + 13 个外键 |

连接串：

```
postgresql://root:<DB_PASS>@192.168.150.101:5433/nova_shop
```

---

## 1. 登录虚拟机并确认环境

```bash
ssh root@192.168.150.101
# 输入密码后进入

docker --version          # Docker version 26.1.4
docker ps                 # 查看现有容器与端口占用
```

本次检查：`hm-postgres` 已占用 `5432`，`5433` 空闲。所以新容器用 5433。

---

## 2. 创建 PostgreSQL 容器（独立实例）

一条命令完成：建容器、建用户、建库、端口映射、数据持久化、开机自启。

```bash
docker run -d \
  --name nova-postgres \
  --restart unless-stopped \
  -e POSTGRES_USER=root \
  -e POSTGRES_PASSWORD=<DB_PASS> \
  -e POSTGRES_DB=nova_shop \
  -e TZ=Asia/Shanghai \
  -p 5433:5432 \
  -v nova_pgdata:/var/lib/postgresql/data \
  postgres:16
```

参数说明：

| 参数 | 作用 |
|---|---|
| `--name nova-postgres` | 容器名，后续 `docker exec` 用 |
| `--restart unless-stopped` | **开机自启**：宿主机/Docker 重启后自动拉起；手动 stop 才不自启 |
| `POSTGRES_USER=root` | 启动时自动创建超级用户 `root` |
| `POSTGRES_PASSWORD=<DB_PASS>` | 该用户密码 |
| `POSTGRES_DB=nova_shop` | 启动时自动创建数据库 `nova_shop`（owner 为 root） |
| `-p 5433:5432` | 宿主机 5433 → 容器 5432 |
| `-v nova_pgdata:...` | 命名数据卷，容器删除/重建数据不丢 |

等待数据库就绪（看到 `accepting connections` 即可）：

```bash
docker exec nova-postgres pg_isready -U root -d nova_shop
```

验证自启策略：

```bash
docker inspect nova-postgres --format '{{.HostConfig.RestartPolicy.Name}}'   # unless-stopped
systemctl is-enabled docker                                                   # enabled
docker ps --filter name=nova-postgres                                        # Up
```

---

## 3. 执行建表脚本 `schema.sql`

项目脚本位于 `D:/Code/gpt-shopping/sql/schema.sql`。上传到虚拟机再复制进容器执行：

```bash
# 本机（Windows Git Bash）上传
scp D:/Code/gpt-shopping/sql/schema.sql root@192.168.150.101:/root/nova_schema.sql

# 虚拟机上执行
ssh root@192.168.150.101
docker cp /root/nova_schema.sql nova-postgres:/tmp/nova_schema.sql
docker exec nova-postgres psql -U root -d nova_shop -f /tmp/nova_schema.sql
```

看到一长串 `CREATE TABLE` / `CREATE INDEX` / `CREATE VIEW`，最后 `COMMIT`，且没有 `ERROR` 即成功。

验证建表结果：

```bash
# 表数量（应 14）、视图（应 1）、索引（应 42）
docker exec nova-postgres psql -U root -d nova_shop -Atc \
  "SELECT 'tables='||count(*) FROM pg_tables WHERE schemaname='public'; \
   SELECT 'views='||count(*) FROM pg_views WHERE schemaname='public'; \
   SELECT 'indexes='||count(*) FROM pg_indexes WHERE schemaname='public';"

# 表名清单
docker exec nova-postgres psql -U root -d nova_shop -Atc \
  "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY 1;"
```

14 张表：`articles categories deliveries offers order_items order_status_logs orders
payment_callbacks payment_options payments plans products redeem_codes tickets`，视图 `v_offers`。

---

## 4. 从本机连接测试（实测通过）

### 4.1 端口可达性

```bash
# Git Bash
python -c "import socket;s=socket.socket();s.settimeout(5);s.connect(('192.168.150.101',5433));print('OK')"
```

### 4.2 真实连接与查询

```bash
pip install psycopg2-binary
```

```python
import psycopg2

conn = psycopg2.connect(
    host="192.168.150.101", port=5433,
    dbname="nova_shop", user="root", password="<DB_PASS>",
    connect_timeout=10,
)
cur = conn.cursor()
cur.execute("SELECT current_user, current_database(), version();")
print(cur.fetchone())                              # root, nova_shop, PostgreSQL 16.14
cur.execute("SELECT count(*) FROM pg_tables WHERE schemaname='public';")
print("表数量:", cur.fetchone()[0])                # 14
cur.execute("SELECT count(*) FROM v_offers;")
print("v_offers 行数:", cur.fetchone()[0])         # 0（待灌种子数据）
conn.close()
```

本次实测输出：

```
连接成功: root @ nova_shop
版本: PostgreSQL 16.14 (Debian 16.14-1.pgdg13+1)
表数量: 14
v_offers 行数: 0
本机 -> 新容器 5433 连接测试通过
```

### 4.3 常见客户端连接串

| 工具 | 配置 |
|---|---|
| DBeaver / Navicat | Host `192.168.150.101`，Port `5433`，DB `nova_shop`，User `root`，Password `1234` |
| SQLAlchemy | `postgresql+psycopg2://root:<DB_PASS>@192.168.150.101:5433/nova_shop` |
| psql | `psql "postgresql://root:<DB_PASS>@192.168.150.101:5433/nova_shop"` |
| Spring Boot | `jdbc:postgresql://192.168.150.101:5433/nova_shop` |

> 若连不上：检查虚拟机防火墙（`systemctl is-active firewalld`，本次为 inactive）、
> 云平台安全组是否放行 **5433**、容器端口映射是否正常（`docker port nova-postgres`）。

---

## 5. 后端工程连接配置

`backend/src/main/resources/application.yml` 已指向新容器：

```yaml
spring:
  datasource:
    url: ${DB_URL:jdbc:postgresql://192.168.150.101:5433/nova_shop}
    username: ${DB_USER:root}
    password: ${DB_PASS:1234}
```

可用环境变量覆盖，便于切换环境：

```bash
DB_URL=jdbc:postgresql://localhost:5432/nova_shop DB_USER=xxx DB_PASS=xxx \
  java -jar target/nova-shop-backend-0.1.0.jar
```

---

## 6. 常用运维命令

```bash
docker start nova-postgres        # 启动
docker stop nova-postgres         # 停止（手动 stop 后重启宿主机不会再自启）
docker restart nova-postgres      # 重启
docker logs -f nova-postgres      # 看日志
docker port nova-postgres         # 看端口映射
docker exec -it nova-postgres psql -U root -d nova_shop   # 进 psql

# 数据备份
docker exec nova-postgres pg_dump -U root nova_shop > nova_shop.sql
```

---

## 7. 附：为什么不用已有的 5432 容器

虚拟机上的 `hm-postgres` 属于另一个 agent-service 项目，superuser 是 `insurance`，
里面已有 `insurance` 库。为了不对现有项目造成任何影响，本项目**新建独立容器 + 独立端口**。
如需复用它（在自己隔离环境中），可在其容器内创建 `root` 角色与 `nova_shop` 库后执行同样的
`schema.sql`，但要注意与现有数据共存的风险。

---

## 8. 数据约定提醒

- 金额字段全部为**整数分**（`BIGINT`，`*_minor` 后缀），`19900` = ¥199.00，**禁止用浮点**。
- `payment_options.version` 是报价版本号，改价 +1，下单时校验防"看到旧价下单"。
- 订单有**两套独立状态机**：`order_status`（支付域）与 `delivery_status`（交付域）。
- 访问凭据 `access_token` 明文只返回一次，数据库只存 SHA-256（`access_token_hash`）。
