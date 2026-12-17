# 辰光Agent平台 总体架构设计计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 明确辰光Agent平台「前后端分离」的总体架构、模块边界与文档体系，作为各模块计划书的总纲。

**Architecture:** 前端为 React 19 单页应用（PC 端），后端为 Python FastAPI 异步服务，通过 REST `/api/v1` 通信；后端统一采用 `api → service → repository → model` 四层结构，公共能力沉淀在 `src/core` 与 `src/infra`。

**Tech Stack:** 前端 React 19 + TypeScript + Vite 7 + React Router v7 + Tailwind CSS v4 + Shadcn/Radix UI；后端 Python 3.13 + FastAPI + SQLAlchemy 2.0（异步）+ Pydantic v2 + Alembic + PyJWT + bcrypt；本地 SQLite / 生产 MySQL，fakeredis / Redis，本地文件存储 / MinIO。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（RBAC 需求）、`docs/PROJECT_SPEC.md`（平台整体说明）、`docs/design/ui/ChenguangAgentDesign.md`（原型设计说明）

## Global Constraints

- 形态：**前后端分离** Web 应用，仅 PC 端；**明确不做**移动端（鸿蒙、Android、iOS）与微信小程序。
- 前端技术栈固定为 React 生态；状态管理不引入新全局状态库，权限上下文使用 React Context 实现。
- 后端技术栈固定为 Python + FastAPI + SQLAlchemy + Pydantic；V2 不新增第三方依赖。
- 统一响应格式：HTTP 状态码 200，响应体 `{ "code": 200, "message": "success", "data": ... }`；业务异常通过 `BizException(code, message)` 抛出。
- 本地开发免 Docker：`DATABASE_URL` 使用 `sqlite+aiosqlite:///./chenguang.db`，缓存使用 fakeredis，存储自动降级为本地目录；生产使用 MySQL / Redis / MinIO。
- 数据库层不改表结构，仅调整 `init_data.py` 种子数据；权限依赖、错误码与前端权限控制等代码变更按 RBAC 计划实施；所有变更向后兼容。`database-plan.md` Task 2（SQLite 外键约束启用与 `Prompt.versions` cascade 配置）属于**待需求方确认扩展项**，获批后才执行（见第 7 节范围分层说明）。
- 本计划阶段**只产出设计文档，不编写任何实现代码**。
- 计划书命名规范：`docs/design/plans/[模块名称]-plan.md`。

## Review Focus

- **401 与 403 的边界**：已登录但无权限必须返回业务码 403，若误用 401 会让前端清除 token 跳转登录，破坏体验。
- **权限实时性**：角色/权限调整后下一次请求立即生效；若在进程内缓存权限，回收权限将不生效。
- **SQLite 与 MySQL 差异**：主键自增、JSON、Numeric 字段在两种数据库都必须可用，模型字段需兼容（`id` 已通过 `with_variant` 处理）。
- **前端 Mock 模式与真实模式差异**：`VITE_USE_MOCK=false` 才走真实 API；Mock 模式不应因权限守卫阻塞原型与演示。
- **文档与现状漂移**：原型 HTML 的视觉 token 与 `ChenguangAgentDesign.md` 描述色值不一致时，以现有原型 HTML 变量为准，避免设计与实现两头对不上。

---

## 1. 系统上下文

```
┌──────────────────────────────┐        HTTPS / REST JSON        ┌──────────────────────────────┐
│  浏览器（PC）                 │  ─────────────────────────────> │  FastAPI 后端（src/）         │
│  React SPA（app/）            │  Authorization: Bearer <JWT>    │  /api/v1/**                  │
│  Vite 构建                    │  <───────────────────────────── │  统一 ResponseSchema          │
└──────────────────────────────┘                                 └──────────────┬───────────────┘
                                                                                │
                                              ┌─────────────────────────────────┼──────────────────────────┐
                                              ▼                                 ▼                          ▼
                                     SQLAlchemy Async ORM             Redis / fakeredis            本地文件 / MinIO
                                     SQLite(dev) / MySQL(prod)        验证码缓存                    知识库文档存储
```

## 2. 模块划分与计划书索引

| 模块 | 后端目录 | 前端目录 | 数据库表 | 计划书 |
|------|---------|---------|---------|--------|
| 总体架构 | `src/core`、`src/infra` | `app/src` | — | `architecture-plan.md`（本文件） |
| 数据库设计 | 全部 `src/modules/*/model.py` | — | 全部 15 张表 | `database-plan.md` |
| UI 原型设计 | — | `docs/ui/*.html`（含计划新增 `v0_login.html`、`v10_auth_states.html`）、`app/src/pages` | — | `ui-prototype-plan.md` |
| RBAC（认证+授权+用户/角色/权限） | `modules/auth`、`captcha`、`user`、`role`、`permission` | `pages/Login`、`pages/system`、`components/AuthGuard`、`contexts/` | `users`、`roles`、`permissions`、`user_roles`、`role_permissions` | `rbac-plan.md` |
| 供应商 | `modules/provider` | `pages/model/Providers` | `model_providers` | `provider-plan.md` |
| 模型 | `modules/model` | `pages/model` | `models` | `model-plan.md` |
| Prompt | `modules/prompt` | `pages/prompt` | `prompts`、`prompt_versions` | `prompt-plan.md` |
| 知识库 | `modules/knowledge` | `pages/knowledge` | `knowledge_bases`、`documents`、`segments` | `knowledge-plan.md` |
| 工具 | `modules/tool` | `pages/tool` | `tools` | `tool-plan.md` |
| Agent | `modules/agent` | `pages/agent` | `agents`、`agent_versions` | `agent-plan.md` |
| 平台页面（工作台/对话日志/数据统计/系统扩展页） | 暂无后端 | `pages/Dashboard`、`conversation`、`analytics`、`system` 其余页 | — | `platform-pages-plan.md` |

## 3. 后端架构分层

### 3.1 每个业务模块五件套

| 文件 | 职责 |
|------|------|
| `model.py` | ORM 模型，继承 `BaseModel`（自带 `id`、`created_at`、`updated_at`） |
| `schema.py` | Pydantic v2 请求体（Create/Update）与响应体（Read） |
| `repository.py` | 继承 `BaseRepository[T]`，提供 CRUD、分页搜索与模块专用查询 |
| `service.py` | 业务规则校验、ORM ↔ Schema 转换 |
| `api.py` | 路由声明、依赖注入、权限依赖 `Depends(require_permission(...))` |

### 3.2 公共基础设施

| 位置 | 职责 |
|------|------|
| `src/core/deps.py` | `get_db`、`get_current_user`、`PageParams` |
| `src/core/permissions.py`（V2 新增） | `require_permission(code)` 依赖工厂与权限匹配逻辑 |
| `src/core/exceptions.py` | `BizException` 与错误码常量（V2 新增 403 常量） |
| `src/core/base_repository.py` | `get_page(offset, limit, keyword, search_fields)` 通用分页 |
| `src/core/base_schema.py` | `ResponseSchema[T]`、`PageResult[T]` |
| `src/infra/database.py` | 异步引擎与会话工厂（SQLite 外键约束启用见 `database-plan.md` Task 2，待确认扩展） |
| `src/infra/redis_cache.py` | 缓存客户端（fakeredis 兼容 Redis 接口） |
| `src/infra/` 存储组件 | MinIO 客户端，不可用时降级本地目录 |
| `src/main.py` | 应用工厂：lifespan、CORS、路由注册（统一 `/api/v1` 前缀）、异常处理器 |

### 3.3 请求处理链路

```
HTTP 请求
  → LoggingMiddleware（耗时日志）
  → 路由匹配 /api/v1/<module>
  → 依赖链：require_permission(code)
        → get_current_user（解析 JWT → 查询用户 → 校验 is_active）
        → 超级管理员放行 / 聚合角色权限 / 精确或通配匹配 / 不满足抛 BizException(403)
  → api.py（调用 service）
  → service.py（业务校验 + repository）
  → repository.py（SQLAlchemy 异步查询）
  → ResponseSchema 包装统一返回
  → 异常处理器：BizException → HTTP 200 + 业务码；其他异常 → HTTP 500
```

## 4. 前端架构

| 层 | 位置 | 说明 |
|----|------|------|
| 路由 | `app/src/App.tsx` | `/login` 独立；其余路由包裹登录守卫与 `DashboardLayout` |
| 布局 | `app/src/layouts/DashboardLayout.tsx` | 侧边栏菜单、面包屑、用户下拉、退出登录 |
| 页面 | `app/src/pages/<module>/` | 每个模块一个目录，`index.ts` 统一导出 |
| 登录态 | `app/src/contexts/AuthContext.tsx`（V2 新增） | 保存 token、当前用户、`is_superuser`、`roles`、`permissions`；刷新后重新拉取 `/users/me` |
| 权限工具 | `app/src/utils/permission.ts`（V2 新增） | 精确匹配、`资源:*` 通配、超级管理员放行 |
| 路由守卫 | `app/src/components/AuthGuard.tsx`（保留）、`PermissionRoute`（V2 新增） | 未登录跳 `/login`；已登录无权限展示无权限提示 |
| 服务层 | `app/src/services/` | `config.ts` 控制 `VITE_USE_MOCK`；每个模块导出 mock 或 api 实现单例 |
| HTTP 客户端 | `app/src/services/api/client.ts` | 注入 Bearer token；业务码 401 清 token 跳登录；业务码 403 仅提示无权限 |

## 5. 接口与约定

- 所有模块路由统一挂载在 `/api/v1` 前缀下（健康检查 `/health` 除外）。
- 分页参数：`page`（≥1）、`page_size`（1–100，默认 10/20 按模块现状）、`keyword`；分页响应 `{ items, total, page, page_size }`。
- 白名单接口（无需登录）：`GET /health`、`GET /api/v1/captcha`、`POST /api/v1/captcha`、`POST /api/v1/auth/login`。
- 仅需登录接口：`GET /api/v1/users/me`。
- 其余接口均需登录且声明权限码（详见 `rbac-plan.md` 第 6 节与各模块计划书）。
- 错误码：`401` 未登录/token 失效/用户不存在/账号禁用；`403` 已登录无权限；`10001` 验证码不存在或过期；`10002` 用户不存在；`10003` 密码错误；`10004` 账号禁用；`10005` 验证码错误。

## 6. 安全与部署边界

- 认证：JWT（HS256，默认 30 分钟）置于 `Authorization: Bearer <token>`，payload 仅含 `sub`、`username`、`email`，不含角色与权限。
- 授权：每次请求实时查询数据库判断，不缓存；超级管理员 `is_superuser=true` 全部放行。
- 密码：bcrypt 哈希存储；供应商 `api_key` 字段的 ORM 注释标注“加密存储”，实际当前实现为明文保存，V2 不改存储方式；接口响应不回显、更新留空不覆盖原值列为待确认扩展项。
- 退出登录：仅前端清除 token；V2 不做服务端 token 黑名单与刷新。
- 前端构建：`npm run build`；后端启动：`uvicorn src.main:app --port 8080 --reload`；一键启动：`start.bat`（GBK + CRLF）。

> 说明：第 8 节 Task 1 的产物即本批 11 份计划书，复选框留空表示"后续代码实施阶段按此核对"；计划书本身已完成交付。RBAC 跨模块实体（5 张系统表）的局部类图/ER 图见 `rbac-plan.md` 第 2.1 节，全局 15 张表见 `database-plan.md`，两者一致。

- **权限码权威来源**：权限码目录以 `rbac-plan.md` 第 5–6 节与 PRD 第 8 节为准；路由权限以 `rbac-plan.md` 第 9.3 节为准；菜单元数据以 `rbac-plan.md` 第 9.2 节为准；其他计划中的重复表格仅为方便阅读的摘录，冲突时以权威来源为准。

## 7. 各模块计划书统一模板

每份模块计划书包含：

1. 模块定位与范围边界（In / Out of Scope）。
2. 架构设计（前后端分层、页面与接口映射）。
3. UI 页面设计（静态原型 HTML + CSS + JavaScript 的页面清单、布局、交互与权限态）。
4. 数据库设计（概念模型类图 + 物理模型 ER 图 + 数据字典；无表模块说明"无表"）。
5. 接口与权限码清单。
6. 实施任务（可勾选步骤，仅描述产物与验收方式，不写实现代码）。
7. 验收标准与风险。

> **范围分层说明（重要）**：PRD V2 的验收对象是 RBAC（认证 + 授权）。各模块计划中的任务按与 V2 的关系分三层：
>
> 1. **V2 必做（PRD 明确）**：Task 1 权限依赖、前端菜单/路由/按钮权限、`/users/me` 扩展、种子幂等、错误码 10005/401/403 等。
> 2. **通过 V2 验收所必需的契约修复**：如 Agent/Prompt 回滚请求体 `version_id` 对齐、`client.ts` 处理业务码 401/403、`/users/me` 联调所需前端类型对齐——不修复会导致 V2 验收项（AC10/AC11、回滚验收）无法通过。
> 3. **待需求方确认的扩展项（不默认纳入 V2 验收）**：各模块 Task 2/3 中超出 RBAC 范围的业务修复与增强，包括知识库异步分段处理与关键词检索测试、Agent 存量平铺配置归一化与类型枚举、工具类型枚举与 Function Calling 生成、供应商 `model_count` 与枚举校验、模型默认标记规则、`database-plan` Task 2 的 SQLite 外键启用与 Prompt 级联、新增 `/tools/:id/edit` 路由、工作台快捷入口按权限隐藏、供应商 API Key 与枚举校验等待确认项（逐项见各模块计划“范围层级标注”小节）等。这些项目已列入对应计划供执行，但**是否纳入本次 V2 交付/验收需需求方逐项确认**；未确认的项可拆到后续批次，互不阻塞 RBAC 验收。
>
> 更进一步的模型推理与向量检索算法（embedding/pgvector）属于后续版本增强，不在本计划范围。

## 8. 实施任务

### Task 1: 建立设计计划书目录与索引

**Files:**
- Create: `docs/design/plans/architecture-plan.md`
- Create: `docs/design/plans/database-plan.md`
- Create: `docs/design/plans/ui-prototype-plan.md`
- Create: `docs/design/plans/rbac-plan.md`
- Create: `docs/design/plans/provider-plan.md`
- Create: `docs/design/plans/model-plan.md`
- Create: `docs/design/plans/prompt-plan.md`
- Create: `docs/design/plans/knowledge-plan.md`
- Create: `docs/design/plans/tool-plan.md`
- Create: `docs/design/plans/agent-plan.md`
- Create: `docs/design/plans/platform-pages-plan.md`

> 实施顺序：`database-plan.md` Task 2（SQLite 外键约束启用与 Prompt 删除 cascade）为待确认扩展项，获批后置于最前，否则跳过 → `rbac-plan.md` Task 1–8（错误码、权限依赖、种子、登录态、路由与菜单守卫）→ 各业务模块 Task 1（接口权限）、Task 2 中的 V2 契约修复步骤（Prompt/Agent 回滚对齐）、Task 3 的权限部分 → `rbac-plan.md` Task 9（系统管理三页按钮与全站复核）→ `platform-pages-plan.md` Task 1–2（仅登录路由核对与页面降级）→ `rbac-plan.md` Task 10 测试与验收；各模块其余标为“待确认扩展”的步骤经需求方逐项确认后单独执行；原型统一由 `ui-prototype-plan.md` Task 2–3 完成，各模块 Task 4 只读核对。
>
> 按钮权限主责：各业务模块 Task 3 负责本模块页面按钮显示/隐藏，`rbac-plan.md` Task 9 负责系统管理三页（用户/角色/权限）按钮并做全站复核（只读），避免重复实现。
>
> 接口权限主责：各业务模块 Task 1 负责本模块 `api.py` 的 `require_permission` 依赖；`rbac-plan.md` Task 5 为跨模块只读复核与低权限遍历验证。测试文件统一放 `test/`（各模块 `test/test_<模块>.py`，权限测试可汇总到 `test/test_authz.py`）。

**Interfaces:**
- Consumes: `docs/prd/PROJECT_SPEC_V2.md`、`docs/PROJECT_SPEC.md`、`docs/design/ui/ChenguangAgentDesign.md`
- Produces: 计划书文档索引（本文件第 2 节）

- [ ] **Step 1:** 核对仓库中已有模块目录、路由、ORM 模型与原型文件，确保计划书内路径与命名均真实存在。
- [ ] **Step 2:** 逐个编写模块计划书，统一包含第 7 节模板所列章节。
- [ ] **Step 3:** 交叉核对所有计划书中的权限码、错误码、表名与接口路径，确认与 PRD 第 8 节一致。
- [ ] **Step 4:** 核对所有计划书仅包含文档与图表，不包含实现代码。
- [ ] **Step 5:** 提交计划书文档（提交信息由用户指定）。

## 9. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| A1 | 计划书完整性 | 11 份计划书均存在于 `docs/design/plans/`，命名均为 `[模块名称]-plan.md` |
| A2 | 架构约束 | 所有计划书体现前后端分离、React 前端、FastAPI 后端，不包含移动端/小程序设计 |
| A3 | UI 设计覆盖 | 每份含前端页面的计划书均给出静态 HTML/CSS/JS 原型页面清单与交互说明 |
| A4 | 数据库设计覆盖 | `database-plan.md` 含全局概念模型类图与物理 ER 模型（15 张表）；有独立数据表的各模块计划书（含 RBAC 局部 5 表）均含本模块类图与 ER 图；无表模块明确写明无表 |
| A5 | 需求一致性 | 权限码、错误码、接口覆盖范围与 `docs/prd/PROJECT_SPEC_V2.md` 一致 |
| A6 | 不写代码 | 计划书内仅含文档、表格、Mermaid 图与验证命令，无实现代码片段 |

## 10. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| 现有原型 HTML 与设计说明色值不一致 | 视觉实现口径不统一 | 以 `docs/ui/*.html` 的 CSS 变量为原型基线，`ChenguangAgentDesign.md` 仅作设计原则参考 |
| 业务模块接口数量多（PRD 统计 76 个） | 补权限依赖时遗漏接口 | 以各模块 API 文件逐一核对，并以未授权用户遍历测试兜底 |
| 老库已有通配权限记录 | 新种子只写细粒度权限码后语义变化 | 保留匹配逻辑对通配的支持，种子不删除老记录 |
| 前后端权限判断逻辑不一致 | 前端显示按钮但后端拒绝，或反之 | 前后端共用同一规则：精确匹配 + `资源:*` + `is_superuser` |
