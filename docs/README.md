# agent-service 学习文档

> 面向：**Java 开发工程师，0 基础入门 Python + Agent 开发**
> 项目：`D:\Code\hm-insurance\agent-service`（FastAPI + SQLAlchemy 异步 + PostgreSQL）
> 当前状态：只有 `product` 一个业务模块 + 一个 `GET /api/v1/products` 接口，Agent 层尚未开始。

---

## 一、这套文档怎么读

按顺序读，别跳：

| # | 文档 | 解决什么问题 | 建议用时 |
|---|---|---|---|
| 01 | [项目架构与 SpringBoot 对照](01-项目架构与SpringBoot对照.md) | 每个文件夹干嘛？和 Spring Boot 差在哪？ | 40 min |
| 02 | [products 接口执行全链路](02-products接口执行全链路.md) | 一个请求从进来到返回，经过了哪些代码？ | 60 min |
| 03 | [新增 candidates 接口实战](03-新增candidates接口实战.md) | 照着做，从 0 加一个带多条件查询的接口 | 90 min |
| 04 | [Python 语法速查（Java 视角）](04-附录-Python语法速查（Java视角）.md) | 语法看不懂时当字典查 | 随时 |
| 05 | [tokyo112 站点技术分析与购买流程](05-tokyo112站点技术分析与购买流程.md) | 独立分析：一个虚拟商品自动发卡站的技术栈、API 设计与完整下单/支付/交付流程 | 参考用 |

**推荐读法**：

1. 先花 5 分钟把 02 篇的**启动时序图**和**请求时序图**看一眼，建立"两个阶段"的概念。
2. 再读 01 篇，把目录结构和 Spring Boot 对应上。
3. 然后精读 02 篇，在 IDEA 里按"调用栈清单"打断点，实际调一次接口，看着变量走一遍。
4. 最后读 03 篇，自己动手把 `candidates` 接口敲一遍（**不要复制粘贴**，敲一遍才有肌肉记忆）。
5. 04 篇只有卡住时才查。

---

## 二、项目速览

### 技术栈

| 层 | 技术 | Java 对应 |
|---|---|---|
| Web | FastAPI 0.162 | Spring MVC |
| 服务器 | uvicorn | Tomcat |
| 校验/序列化 | Pydantic 2 | Jackson + Bean Validation |
| 配置 | pydantic-settings | `application.yml` + `@ConfigurationProperties` |
| ORM | SQLAlchemy 2.1（异步） | JPA / MyBatis |
| 驱动 | asyncpg | PG JDBC |
| 数据库 | PostgreSQL（192.168.150.101:5432/insurance） | 同 |
| 日志 | structlog | SLF4J + Logback |
| 依赖管理 | uv | Maven |
| Python | 3.14.10 | JDK |

### 目录一句话

```
app/main.py          启动类（≈ @SpringBootApplication）
app/core/            配置 + 日志（≈ application.yml + logback.xml）
app/infra/database.py 引擎/连接池/Session（≈ DataSource + HikariCP）
app/common/models.py ORM 基类 + Mixin（≈ @MappedSuperclass）
app/modules/product/ 业务模块：router/service/repository/models/schemas
                     （≈ controller/service/mapper/entity/dto）
```

### 启动

```powershell
# 在 D:\Code\hm-insurance\agent-service 下
.venv\Scripts\python.exe -m app.main
```

就绪标志：

```
【安心保】应用启动中...
数据库连接池初始化成功~✅️
INFO:     Uvicorn running on http://0.0.0.0:8001 (Press CTRL+C to quit)
```

### 自测

```powershell
# 健康检查
curl.exe -s http://127.0.0.1:8001/health

# 产品列表（当前唯一业务接口）
curl.exe -s "http://127.0.0.1:8001/api/v1/products?category=medical"

# 自动生成的接口文档（推荐新手用这个点着测）
# 浏览器打开 http://127.0.0.1:8001/docs
```

---

## 三、先记住这 5 句话

1. **没有 Spring 容器**：`Depends(get_product_service)` 就是手工装配，看得见每一步。
2. **`import` 会执行文件**：`settings = Settings()` 在 import 时跑一次，之后全局复用。
3. **`select(Product)` 不是 SQL**：它是表达式树，`await session.scalars(...)` 那一刻才真正查库。
4. **类型注解在 FastAPI 里是真的**：写 `limit: int = Query(ge=1)`，传 0 自动 422。
5. **全链路 `async`**：每一层都要 `await`，少一个就是 bug。

---

## 四、已知的坑（文档里都标了）

| 位置 | 问题 | 详见 |
|---|---|---|
| `app/core/config.py` | `db.name` 没拼进连接串，靠"用户名=库名"巧合正确 | 01 篇 §6 细节 1 |
| `app/modules/product/schemas.py` | 响应字段非空，但数据库列可空 → 遇 NULL 会 500 | 01 篇 §6 细节 2 |
| `app/main.py` | `CORSMiddleware` 导入了没用 → 前端联调会跨域失败 | 01 篇 §7 |
| `app/main.py` | `reload=False`，改代码必须重启 | 03 篇 §5.1 |
| 全局 | 没有 `tests/`、没有 Alembic、没有全局异常处理 | 01 篇 §7 |

---

## 五、下一步（学完这 4 篇之后）

1. **补测试**：`uv add --dev pytest`，把 03 篇进阶 4 的用例跑起来。
2. **补 CORS**：把 `CORSMiddleware` 用上，前端才能跨域调。
3. **补迁移**：引入 Alembic，表结构变更才有版本可追溯（≈ Flyway）。
4. **加第二个模块**：照着 `modules/product/` 复制一份 `modules/order/`，体会"垂直切片"的好处。
5. **进 Agent**：用 LangChain 把 `ProductService` 的方法包成 tool，让 LLM 自己决定调哪个接口。
   （`pyproject.toml` 里的 `langchain`、`langgraph`、`langchain-deepseek` 就是为这一步准备的。）

---

## 六、关于文档里的代码

- 01/02 篇引用的代码**与你项目里的文件逐行一致**（含行号）。
- 03 篇的 `candidates` 实现**已经写进项目并提交**（`app/modules/product/` 下的 repository / service / router），
  文中"实测结果"的返回码、条数、JSON 都是对真实数据库跑出来的输出。
- 03 篇写作时用的是一版"教学版契约"（新建 Schema、默认 3 条、枚举校验），
  最终实现按产品给出的正式契约调整为：**复用 `ProductResponse`、`categories` 必填、默认 5 条**，
  文档已同步更新为最终版本。
- 文档里提到的 `PostgresDsn(path=...)` 修复、逗号分隔参数的实现，也都实际跑通过。
