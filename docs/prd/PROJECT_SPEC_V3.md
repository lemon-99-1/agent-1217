# 辰光Agent平台 — 产品需求文档 V3（全量版）

> 本文档是辰光Agent平台的全量（Full Version）产品需求文档（PRD），将 V1《项目说明书》（`docs/PROJECT_SPEC.md`）与 V2《产品需求文档 V2》（`docs/prd/PROJECT_SPEC_V2.md`，RBAC 增量需求）整合为单一的需求基线，用于需求对齐、评审、开发实现与验收。
>
> **版本号说明**：本文档为文档版本 V3.0（全量整合版）。原 V2 文档中的「V3 规划」指**产品下一迭代版本**（智能助手模块），与本文档版本号不是同一概念；本文档统一称为「后续版本规划」（见 3.3 节）。

**目录**：1 文档信息 · 2 项目概述 · 3 范围 · 4 术语 · 5 总体方案 · 6 功能需求 · 7 权限码总表 · 8 数据模型 · 9 接口与错误码约定 · 10 非功能需求 · 11 验收标准 · 12 实施范围 · 13 附录 A：前端菜单与权限映射 · 14 附录 B：系统目录结构 · 15 附录 C：后端架构详解 · 16 附录 D：前端架构详解 · 17 附录 E：开发约定与规范 · 18 附录 F：环境搭建与关键依赖 · 19 附录 G：设计文档索引 · 20 附录 H：历史变更记录

---

## 1. 文档信息

| 项目 | 内容 |
|------|------|
| 文档名称 | 辰光Agent平台 — 产品需求文档 V3（全量版） |
| 版本 | V3.0 |
| 文档定位 | 全量 PRD：产品需求 + 平台总览 + 架构与开发说明 |
| 基线文档 | `docs/PROJECT_SPEC.md`（V1 项目说明书）、`docs/prd/PROJECT_SPEC_V2.md`（V2 RBAC 增量 PRD） |
| 本期新增 | RBAC：认证（登录）、授权（接口级权限校验） |
| 本期不包含 | 智能助手（规划至后续版本） |
| 适用对象 | 产品、后端、前端、测试 |

### 1.1 变更记录

| 版本 | 内容 |
|------|------|
| V1 | 平台整体说明（架构、模块、开发规范、待实现清单） |
| V2 | 新增 RBAC 模块需求：认证、授权、权限码目录、前端权限控制、验收标准；明确智能助手延后至下一产品版本 |
| V3 | 全量整合版：合并 V1 平台说明与 V2 RBAC 需求为单一文档；统一术语、章节编号与交叉引用；按当前系统现状更新模块实现状态 |

---

## 2. 项目概述

### 2.1 项目定位

辰光Agent平台是一个**企业级 AI Agent 管理平台**，提供 Agent 全生命周期管理、知识库（RAG）管理、Prompt 工程、模型管理、工具编排、对话日志分析等能力。

### 2.2 技术架构

项目采用**前后端分离**架构：

- **后端**：Python 3.13 + FastAPI（异步），位于根目录 `src/`
- **前端**：React 19 + TypeScript + Vite，位于 `app/` 目录
- **数据库**：SQLAlchemy 2.0 异步 ORM。本地开发使用 SQLite（`sqlite+aiosqlite:///./chenguang.db`，免 Docker 安装），生产环境需支持 MySQL（连接串格式见 15.5 节）
- **缓存**：本地开发使用 fakeredis（内存实现，接口与 Redis 一致），生产环境支持 Redis（验证码存储等）
- **对象存储**：MinIO（知识库文档上传）；本地 MinIO 不可用时按 `STORAGE_BACKEND` 配置降级为本地目录存储
- **数据库迁移**：Alembic

### 2.3 当前开发状态

| 层 | 状态 |
|---|---|
| 后端 — RBAC 基础（用户/角色/权限/认证/验证码） | ✅ 已实现：数据模型、登录、验证码、用户/角色/权限管理接口（用户为查询、创建、删除 + 分配角色，无修改接口） |
| 后端 — 授权（接口级权限校验） | ❌ 待实现：按本文档 6.2 节（含 6.2.3）落地 |
| 后端 — 业务模块（供应商、模型、Prompt、知识库、工具、Agent） | ✅ 已实现：CRUD 等接口（每个模块统一 model / schema / repository / service / api 五件套） |
| 后端 — 对话日志、数据统计、API Key、审计日志、告警规则、系统配置 | ❌ 待实现（无后端模块） |
| 前端 — 全部页面 UI + Mock 数据 | ✅ 已实现 |
| 前端 — 登录页与系统管理页面（用户/角色/权限）对接真实后端 | ✅ 已完成 |
| 前端 — 业务模块页面（Agent/Prompt/知识库/工具等）对接真实 API 类型 | ✅ 已完成 |
| 前端 — RBAC 权限控制（菜单/路由/按钮） | ❌ 待实现：按本文档 6.4 节落地 |
| 前端 — 表单校验（React Hook Form + Zod）、图表集成（Recharts） | ❌ 待实现 |

> 详细历史变更见附录 H。

### 2.4 本期目标：RBAC 完整闭环

平台目前已经具备：
- 完整的用户、角色、权限数据模型（`users` / `roles` / `permissions` 及 `user_roles`、`role_permissions` 关联表）；
- 登录接口 `POST /api/v1/auth/login`（验证码 + 密码 + JWT）；
- 用户、角色、权限以及 Agent、模型、供应商、Prompt、知识库、工具等业务模块的 CRUD 接口；
- 前端登录页与系统管理页面（用户、角色、权限）。

但目前缺少真正意义上的 **RBAC 访问控制**：
- 没有“授权”——没有任何接口校验当前用户是否拥有操作该资源的权限；
- 大部分接口（包括用户、角色、权限的增删改）未要求登录即可访问；
- `is_superuser` 字段已存在但未参与任何判断；
- 权限码（`permissions.code`）只有数据，没有与接口绑定；
- 前端没有基于权限的菜单/按钮控制。

**本期目标**：补齐 RBAC 的完整闭环——
1. **认证**：用户登录后获得身份凭证，可识别“当前是谁”；
2. **授权**：明确“该用户是否有权限操作这个资源”，在后端每个接口上落校验，前端按权限控制界面元素。

---

## 3. 范围

### 3.1 本期范围（In Scope）

1. **认证（登录）**
   - 沿用现有验证码 + 用户名/密码 + JWT 登录流程，明确接口契约与错误码；
   - 统一当前登录用户校验（`get_current_user`），未登录/无效 token/禁用账号统一返回 401 类业务码；
   - 当前用户信息接口 `/api/v1/users/me` 增加权限信息返回（供前端控制菜单和按钮）。
2. **授权（接口级权限校验）**
   - 新增权限校验依赖 `require_permission("资源:动作")`；
   - 超级管理员（`is_superuser=true`）拥有全部权限；
   - 权限码支持精确匹配与 `资源:*` 通配匹配；
   - 权限实时生效：每次请求按用户当前角色/权限判断，改角色或回收权限后无需重新登录；
   - 为现有全部业务接口补充权限码声明（白名单接口除外）。
3. **权限管理**
   - 角色分配权限、用户分配角色沿用现有接口，并纳入权限保护；
   - 权限码目录补全，`init_data.py` 种子数据同步（幂等）。
4. **前端权限控制**
   - 登录后获取当前用户权限码集合；
   - 侧边栏菜单按权限显示/隐藏；
   - 页面路由无权限时给出无权限提示；
   - 操作按钮按权限显示/隐藏/禁用；
   - 处理 401（跳转登录）与 403（无权限提示）业务码。

### 3.2 非目标（Out of Scope）

- **智能助手**：本期不做需求与实现，规划到后续版本（见 3.3 节）。
- 数据级权限（如“只能操作本人/本部门数据”）、多租户、字段级权限；
- 单点登录（SSO/OAuth2）、手机号/邮箱登录、注册、找回密码；
- token 刷新与主动失效（服务端黑名单）；退出登录仅前端清除 token；
- 对话日志、数据统计等尚无后端模块的前端页面的权限控制（仅要求登录，本期不分配权限码）。

### 3.3 后续版本规划

- **智能助手**：下一版本再进行需求对齐、方案设计与实现，本 PRD 不做展开。
  （原 V2 文档将该模块记为「V3 规划」，此处的 V3 指产品迭代版本，与本文档版本号 V3.0 无关。）

---

## 4. 术语

| 术语 | 说明 |
|------|------|
| 认证（Authentication） | 确认用户身份，即登录并校验 JWT |
| 授权（Authorization） | 判断已登录用户是否有权限操作某个资源 |
| 权限码 | `资源:动作` 形式的字符串，如 `user:create`、`agent:publish` |
| 通配权限 | 以 `:*` 结尾的权限码，如 `agent:*`，匹配该资源下所有动作 |
| 超级管理员 | `users.is_superuser = true` 的用户，拥有所有权限 |
| 白名单接口 | 无需登录即可访问的接口（登录、验证码、健康检查） |

---

## 5. 总体方案

### 5.1 授权方案选择

授权实现比较过三种方案：

| 方案 | 说明 | 取舍 |
|------|------|------|
| **方案 1：接口级依赖（已选定）** | 在需要保护的路由上声明 `Depends(require_permission("资源:动作"))`；依赖内部完成登录校验、超级管理员放行、权限码匹配与 403 抛出 | FastAPI 标准写法；路由所需权限一目了然，Swagger 可见，易测试；需要对现有接口逐个补充依赖 |
| 方案 2：全局登录 + 白名单 + 接口依赖 | 在方案 1 基础上加全局默认登录校验中间件/依赖 | 默认受保护、不易漏；多一层基础设施与白名单维护 |
| 方案 3：集中式路径映射表 | 中间件里维护 `方法 + 路径 → 权限码` 映射表统一校验 | 规则集中；但路径匹配脆弱、不易排查、无法体现在路由定义中 |

**结论**：采用 **方案 1（接口级依赖）**。全局默认登录校验（方案 2）与集中映射（方案 3）本期不做。

### 5.2 RBAC 模型

沿用现有数据模型（本期无需改表）：

```
Users ──M:N──> Roles ──M:N──> Permissions
       (user_roles)     (role_permissions)
```

- `users.is_superuser`：为 `true` 时跳过所有权限码校验。
- 用户的有效权限 = 其所有角色所关联的权限码集合（去重）。
- 角色被删除/权限被回收/用户被移除角色后，下一次请求即按最新权限判断。
- 权限码不写入 JWT，JWT 仅承载身份（`sub`、`username`、`email`）。

---

## 6. 功能需求

### 6.1 认证（登录）

#### 6.1.1 获取验证码

- 接口：`GET /api/v1/captcha`
- 返回 base64 图片与唯一 `key`；验证码存入缓存（5 分钟过期）。
- 无需登录。
- 接口：`POST /api/v1/captcha` 用于校验验证码（现有实现保留）。
- 无需登录。

#### 6.1.2 登录

- 接口：`POST /api/v1/auth/login`
- 请求体：

```json
{
  "username": "admin",
  "password": "123456",
  "captcha_key": "uuid",
  "captcha_code": "A3BX"
}
```

- 处理流程：
  1. 校验验证码：验证码不存在或已过期返回业务码 `10001`；验证码错误返回业务码 `10005`（新增，替换现有实现里与“用户不存在”冲突的 `10002`）；
  2. 查询用户：不存在返回业务码 `10002`（用户不存在）；
  3. 账号禁用：`is_active=false` 返回业务码 `10004`（用户已被禁用）；
  4. 校验密码：错误返回业务码 `10003`（密码错误）；
  5. 更新 `last_login`；
  6. 签发 JWT（HS256，默认 30 分钟有效），payload 包含 `sub`（用户 ID 字符串）、`username`、`email`；**不包含角色/权限**。
- 响应：

```json
{ "code": 200, "message": "success", "data": { "access_token": "...", "token_type": "bearer" } }
```

- 无需登录。

#### 6.1.3 登录态校验（所有受保护接口）

- 所有非白名单接口通过 `Authorization: Bearer <token>` 传递 token。
- `get_current_user` 负责：
  - 校验 token 签名与有效期；失败返回业务码 `401`（未登录或 token 已过期）；
  - 按 `sub` 查询用户；用户不存在返回 `401`（用户不存在）；
  - 用户被禁用返回 `401`（账号已被禁用）。
- 退出登录：前端清除本地 token，跳转登录页；本期不提供服务端 token 失效接口。

#### 6.1.4 当前用户信息与权限

- 接口：`GET /api/v1/users/me`
- 仅要求已登录（无权限码要求）。
- 响应在现有 `UserRead` 字段（`id`、`username`、`email`、`is_active`）基础上**新增**：
  - `is_superuser: bool`
  - `roles: [{ id, code, name, ... }]`
  - `permissions: string[]` —— 当前用户有效权限码集合（由其角色关联的权限码去重得到）；若 `is_superuser=true`，返回数据库中全部权限码（与普通用户保持同一结构，前端统一按权限码判断，同时也可用 `is_superuser` 判断）
- 字段新增属于向后兼容变更，不修改原有字段含义。

### 6.2 授权（接口级权限校验）

#### 6.2.1 校验依赖

- 新增依赖工厂（位置：`src/core/`，与 `get_current_user` 同模块或独立模块）：`require_permission(code: str)`。
- 判定顺序：
  1. 执行登录校验（`get_current_user`），未登录/无效 token 返回业务码 `401`；
  2. `user.is_superuser == True` → 直接放行；
  3. 汇总用户所有角色的权限码；
  4. 权限码匹配：
     - 精确匹配：存在权限码 `== required`；
     - 通配匹配：存在权限码形如 `<资源>:*` 且 `required` 以 `<资源>:` 开头（例如 `agent:*` 覆盖 `agent:create`、`agent:publish`）；
     - 任一满足即放行；
  5. 不满足 → 抛出 `BizException(code=403, message="无权限执行该操作")`（或等价的 403 业务码常量）。
- 响应约定沿用项目现状：HTTP 状态码 200，业务体为 `{"code": 403, "message": "...", "data": null}`。
- 校验结果**不缓存**，每次请求实时按数据库当前角色/权限计算。

#### 6.2.2 接口覆盖要求

- 除白名单与“仅需登录”接口外，**所有现有接口**（用户、角色、权限、供应商、模型、Prompt、知识库、工具、Agent 共 76 个接口中需权限码的 72 个）都必须声明对应权限码。
  - 统计口径（不含 `GET /health`）：白名单 3 个（`GET /api/v1/captcha`、`POST /api/v1/captcha`、`POST /api/v1/auth/login`）；仅需登录 1 个（`GET /api/v1/users/me`）；需权限码的 72 个（见第 7 节）。
- 白名单（无需登录、无权限码）：
  - `POST /api/v1/auth/login`
  - `GET /api/v1/captcha`、`POST /api/v1/captcha`
  - `GET /health`
- 仅需登录（无权限码）：
  - `GET /api/v1/users/me`
- 已登录且需要权限码的接口见第 7 节权限码总表。
- 已登录用户被拒绝时必须是 `403` 业务码，不能返回 `401`（避免前端误判为重新登录）。

#### 6.2.3 权限管理接口的授权

- 用户、角色、权限的管理接口本身同样受权限保护：
  - 用户管理：`user:list` / `user:create` / `user:delete`
  - 角色管理：`role:list` / `role:create` / `role:update` / `role:delete` / `role:assign`（给用户分配角色）/ `role:assign-permission`（给角色分配权限）
  - 权限管理：`permission:list` / `permission:create` / `permission:update` / `permission:delete`

### 6.3 权限管理（沿用现有接口）

- 角色 CRUD：`/api/v1/roles` 系列；
- 给角色分配权限：`PUT /api/v1/roles/{role_id}/permissions`，请求体 `{"permission_ids": [...]}`；
- 给用户分配角色：`PUT /api/v1/users/{user_id}/roles`，请求体 `{"role_ids": [...]}`；
- 权限 CRUD：`/api/v1/permissions` 系列；
- 分配变更后下一次请求立即生效，无需用户重新登录。

### 6.4 前端权限控制

1. **登录后获取权限**：登录成功存储 token 后，调用 `GET /api/v1/users/me` 获取 `is_superuser`、`roles`、`permissions`，保存在全局登录态中（刷新页面后重新拉取）。
2. **菜单控制**：侧边栏菜单项根据所需权限码显示/隐藏（映射见第 13 节附录 A）；`is_superuser=true` 时全部显示。
3. **路由控制**：直接访问无权限的页面路由时，展示“无权限访问”提示（或重定向到工作台），不渲染业务内容。
4. **按钮控制**：创建/编辑/删除/发布/回滚/启用/禁用/分配权限/分配角色等操作按钮，根据权限码显示、隐藏或禁用（按钮级权限示例见附录 A）。
5. **错误处理**：
   - 业务码 `401`：清除 token，跳转 `/login`（沿用现有逻辑）；
   - 业务码 `403`：不跳转登录，展示“无权限执行该操作”的错误提示。
6. 登录页、验证码请求不携带 token 也正常工作。

### 6.5 种子数据（`init_data.py`）

- `PERM_DEFS` 扩展为第 7 节完整权限码目录（新增 `role:create`、`role:update`、`role:delete`、`role:assign-permission`、`provider:list`、`provider:create`、`provider:update`、`provider:delete`、`provider:test`、`model:create`、`model:update`、`model:delete` 等缺失项）。`PERM_DEFS` 只写入细粒度权限码，不再写入通配记录（见 7.3 节「实现决定」）。
- 角色默认授权：
  - `admin`（管理员）：绑定全部权限码；
  - `operator`（运营人员）：默认只读，绑定以下查看权限：
    `user:list`、`role:list`、`permission:list`、`provider:list`、`model:list`、`prompt:list`、`knowledge:list`、`tool:list`、`agent:list`；
  - 初始用户 `admin` 保持 `is_superuser=true`。
- 种子逻辑必须**幂等**：对已存在的数据库再次执行时，补齐缺失的权限码、按下方「实现决定」补齐角色-权限绑定，不重复插入、不覆盖用户自定义数据。
- 注意：当前 `init_data.py` 在“已存在用户”时会整体跳过（`if await _count(db, User): return`），需要调整为：权限码与 `admin` 角色默认绑定的同步始终执行（可独立成一段幂等逻辑），其余演示数据保持原有“已存在则跳过”的行为。
- **实现决定（避免与管理员手动回收权限冲突；上方「补齐角色-权限绑定」的精确口径以下列 3 条为准）**：
  - 每次执行：只插入缺失的权限码（按 `code` 判重），不删除、不改已有权限码；
  - 角色默认绑定只在角色**本次新建**时写入（`admin` 绑定全部权限码，`operator` 绑定只读权限）；
  - 对已存在的数据库：把**本次新插入的**权限码绑定到 `admin` 角色，用于老库升级；已经存在但被管理员从角色上移除的权限不自动重新授予；`operator` 的已有绑定不做任何改动。

### 6.6 业务模块功能总览

供应商、模型、Prompt、知识库、工具、Agent 六个业务模块的后端接口与前端页面均已具备，本期仅要求为其接口补充权限码声明（见第 7 节），不新增业务功能；对话日志、数据统计与系统管理扩展仅有前端页面（Mock 数据），后端模块待实现，本期仅要求登录（不分配权限码）：

| 模块 | 能力范围 | 后端状态 | 权限码 |
|------|---------|---------|--------|
| Agent 管理 | Agent CRUD、版本管理、启动/停止、发布、回滚 | ✅ 已实现 | `agent:list` / `agent:create` / `agent:update` / `agent:delete` / `agent:start` / `agent:stop` / `agent:publish` / `agent:rollback` |
| 模型管理（含供应商） | 模型 CRUD；供应商 CRUD、连接测试 | ✅ 已实现 | `model:*` 系列、`provider:*` 系列（见 7.3 节） |
| Prompt 管理 | Prompt CRUD、版本管理、发布、回滚 | ✅ 已实现 | `prompt:*` 系列（见 7.3 节） |
| 知识库管理 | 知识库 CRUD、文档上传/处理（含失败重试）、分段管理、检索测试 | ✅ 已实现 | `knowledge:*` 系列（见 7.3 节） |
| 工具管理 | 工具注册/CRUD、测试、启用/禁用 | ✅ 已实现 | `tool:*` 系列（见 7.3 节） |
| 对话日志 | 对话列表/详情、标注、导出 | ❌ 后端未实现（前端已有页面与 Mock 数据） | 仅需登录（本期不分配权限码） |
| 数据统计 | 用量统计、费用分析、效果评估 | ❌ 后端未实现（前端已有页面与 Mock 数据） | 仅需登录（本期不分配权限码） |
| 系统管理扩展 | API Key 管理、审计日志、告警规则、系统配置 | ❌ 后端未实现（前端已有页面与 Mock 数据） | 仅需登录（本期不分配权限码） |

> 说明：前端存在 `/agents/:id/test`、`/agents/:id/monitor`、`/models/:id/test` 页面，后端暂无独立对应的测试/监控接口，权限码目录未设 `agent:test`、`model:test` 等权限码；这些页面的路由权限归入对应的 `agent:list` / `model:list`（见附录 A）。另：部分动作接口已具备但内部逻辑为占位实现（如供应商连接测试、工具测试、知识库文档处理/检索测试、Agent 启动逻辑），不影响本期 RBAC 范围。前端待完善项：表单校验（React Hook Form + Zod）、图表集成（Recharts）；已完成对接项见附录 H。

---

## 7. 权限码总表

权限码格式：`资源:动作`。通配权限 `资源:*` 匹配该资源下所有权限码。

### 7.1 白名单 / 仅登录接口

| 接口 | 要求 |
|------|------|
| `GET /health` | 公开 |
| `GET /api/v1/captcha` | 公开 |
| `POST /api/v1/captcha` | 公开 |
| `POST /api/v1/auth/login` | 公开 |
| `GET /api/v1/users/me` | 仅需登录 |

### 7.2 系统管理（用户 / 角色 / 权限）

| 权限码 | 名称 | 对应接口 |
|--------|------|---------|
| `user:list` | 查看用户 | `GET /api/v1/users`、`GET /api/v1/users/search`、`GET /api/v1/users/{user_id}`、`GET /api/v1/users/{user_id}/roles` |
| `user:create` | 创建用户 | `POST /api/v1/users` |
| `user:delete` | 删除用户 | `DELETE /api/v1/users/{user_id}` |
| `role:list` | 查看角色 | `GET /api/v1/roles/`、`GET /api/v1/roles/search`、`GET /api/v1/roles/{role_id}` |
| `role:create` | 创建角色 | `POST /api/v1/roles` |
| `role:update` | 修改角色 | `PUT /api/v1/roles/{role_id}` |
| `role:delete` | 删除角色 | `DELETE /api/v1/roles/{role_id}` |
| `role:assign` | 给用户分配角色 | `PUT /api/v1/users/{user_id}/roles` |
| `role:assign-permission` | 给角色分配权限 | `PUT /api/v1/roles/{role_id}/permissions` |
| `permission:list` | 查看权限 | `GET /api/v1/permissions/`、`GET /api/v1/permissions/search`、`GET /api/v1/permissions/{permission_id}` |
| `permission:create` | 创建权限 | `POST /api/v1/permissions` |
| `permission:update` | 修改权限 | `PUT /api/v1/permissions/{permission_id}` |
| `permission:delete` | 删除权限 | `DELETE /api/v1/permissions/{permission_id}` |

> 说明：现有种子中的 `user:update` 暂保留为预留权限码（当前没有对应接口），不强制删除。

### 7.3 业务模块

| 模块 | 权限码 | 名称 | 对应接口 |
|------|--------|------|---------|
| 供应商 | `provider:list` | 查看供应商 | `GET /api/v1/providers`、`GET /api/v1/providers/{provider_id}` |
| 供应商 | `provider:create` | 创建供应商 | `POST /api/v1/providers` |
| 供应商 | `provider:update` | 修改供应商 | `PUT /api/v1/providers/{provider_id}` |
| 供应商 | `provider:delete` | 删除供应商 | `DELETE /api/v1/providers/{provider_id}` |
| 供应商 | `provider:test` | 测试供应商连接 | `POST /api/v1/providers/{provider_id}/test` |
| 模型 | `model:list` | 查看模型 | `GET /api/v1/models`、`GET /api/v1/models/{model_id}` |
| 模型 | `model:create` | 创建模型 | `POST /api/v1/models` |
| 模型 | `model:update` | 修改模型 | `PUT /api/v1/models/{model_id}` |
| 模型 | `model:delete` | 删除模型 | `DELETE /api/v1/models/{model_id}` |
| Prompt | `prompt:list` | 查看 Prompt | `GET /api/v1/prompts`、`GET /api/v1/prompts/{prompt_id}`、`GET /api/v1/prompts/{prompt_id}/versions` |
| Prompt | `prompt:create` | 创建 Prompt | `POST /api/v1/prompts` |
| Prompt | `prompt:update` | 修改 Prompt | `PUT /api/v1/prompts/{prompt_id}` |
| Prompt | `prompt:delete` | 删除 Prompt | `DELETE /api/v1/prompts/{prompt_id}` |
| Prompt | `prompt:publish` | 发布 Prompt | `POST /api/v1/prompts/{prompt_id}/publish` |
| Prompt | `prompt:rollback` | 回滚 Prompt | `POST /api/v1/prompts/{prompt_id}/rollback` |
| 知识库 | `knowledge:list` | 查看知识库 | `GET /api/v1/knowledge-bases`、`GET /api/v1/knowledge-bases/{kb_id}`、`GET /api/v1/knowledge-bases/{kb_id}/documents`、`GET /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/segments`、`GET /api/v1/knowledge-bases/{kb_id}/segments` |
| 知识库 | `knowledge:create` | 创建知识库 | `POST /api/v1/knowledge-bases` |
| 知识库 | `knowledge:update` | 修改知识库/配置/文档重试/分段编辑 | `PUT /api/v1/knowledge-bases/{kb_id}`、`PUT /api/v1/knowledge-bases/{kb_id}/config`、`POST /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/retry`、`PUT /api/v1/knowledge-bases/{kb_id}/segments/{seg_id}` |
| 知识库 | `knowledge:delete` | 删除知识库/文档/分段 | `DELETE /api/v1/knowledge-bases/{kb_id}`、`DELETE /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}`、`DELETE /api/v1/knowledge-bases/{kb_id}/segments/{seg_id}` |
| 知识库 | `knowledge:upload` | 上传文档 | `POST /api/v1/knowledge-bases/{kb_id}/documents` |
| 知识库 | `knowledge:test` | 检索测试 | `POST /api/v1/knowledge-bases/{kb_id}/retrieval-test` |
| 工具 | `tool:list` | 查看工具 | `GET /api/v1/tools`、`GET /api/v1/tools/{tool_id}` |
| 工具 | `tool:create` | 创建工具 | `POST /api/v1/tools` |
| 工具 | `tool:update` | 修改/启用/禁用工具 | `PUT /api/v1/tools/{tool_id}`、`POST /api/v1/tools/{tool_id}/enable`、`POST /api/v1/tools/{tool_id}/disable` |
| 工具 | `tool:delete` | 删除工具 | `DELETE /api/v1/tools/{tool_id}` |
| 工具 | `tool:test` | 测试工具 | `POST /api/v1/tools/{tool_id}/test` |
| Agent | `agent:list` | 查看 Agent | `GET /api/v1/agents`、`GET /api/v1/agents/{agent_id}`、`GET /api/v1/agents/{agent_id}/versions` |
| Agent | `agent:create` | 创建 Agent | `POST /api/v1/agents` |
| Agent | `agent:update` | 修改 Agent | `PUT /api/v1/agents/{agent_id}` |
| Agent | `agent:delete` | 删除 Agent | `DELETE /api/v1/agents/{agent_id}` |
| Agent | `agent:start` | 启动 Agent | `POST /api/v1/agents/{agent_id}/start` |
| Agent | `agent:stop` | 停止 Agent | `POST /api/v1/agents/{agent_id}/stop` |
| Agent | `agent:publish` | 发布 Agent | `POST /api/v1/agents/{agent_id}/publish` |
| Agent | `agent:rollback` | 回滚 Agent | `POST /api/v1/agents/{agent_id}/rollback` |

> 通配权限：`agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*`、`provider:*`、`user:*`、`role:*`、`permission:*` 等分别匹配对应资源前缀下所有权限码。
>
> **实现决定**：`init_data.py` 的 `PERM_DEFS` 只写入本节列出的细粒度权限码，不再写入通配记录；后端匹配逻辑必须继续支持通配，以兼容老库里已有的 `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` 等记录（老记录不删除，管理端仍可查看/编辑）；新建库如需通配权限，可在权限管理页手动创建。

---

## 8. 数据模型

### 8.1 数据库表（沿用现有模型，无表结构变更）

| 表 | 模型类 | 关键字段 |
|----|--------|---------|
| `users` | `User` | `id`、`username`、`email`、`hashed_password`、`is_active`、`is_superuser`、`last_login`、`roles`(M:N) |
| `roles` | `Role` | `id`、`code`、`name`、`description`、`permissions`(M:N) |
| `permissions` | `Permission` | `id`、`code`、`name`、`description` |
| `user_roles` | 关联表 | `user_id`、`role_id`（复合主键） |
| `role_permissions` | 关联表 | `role_id`、`permission_id`（复合主键） |

- 关联关系使用 `lazy="selectin"` 立即加载；所有 ORM 模型继承 `BaseModel`（`id` 自增主键、`created_at`、`updated_at` 自动维护）。
- 权限取值语义见 5.2 节 RBAC 模型。
- 需要变更的仅为 `init_data.py` 中的权限/角色种子数据（见 6.5）。

### 8.2 前端类型定义参考（设计期）

> 以下为 V1 时期整理的前端类型定义（字段为 camelCase，位于旧的 `services/types/` 目录），用于说明各业务模块的数据结构概念；Agent/Prompt/知识库/工具等业务模块页面已改用各模块 API 服务导出的 snake_case 类型（见附录 H），Dashboard、analytics、conversation 及部分 system 页面仍引用旧 `services/types/` 类型；实现时以代码为准。

**Agent** (`types/agent.ts`)：
- `Agent`：id, name, description, type(conversation/tool/analysis/creative/workflow), status(active/inactive/error/draft), modelId, config(AgentConfig), successRate, callCount7d, version, ...
- `AgentConfig`：model(模型参数), prompt(系统提示词), rag(知识库检索配置), tools(工具列表), advanced(欢迎语/建议问题/超时)
- `AgentVersion`：版本管理，含 changelog, isCurrent

**Model** (`types/model.ts`)：
- `Model`：id, name, modelId, providerId, capabilities[], contextLength, status, inputPrice, outputPrice, callCount7d, isDefault
- `ModelProvider`：id, name, type(openai/anthropic/aliyun/azure/local/custom), status, endpoint, modelCount

**Prompt** (`types/prompt.ts`)：
- `Prompt`：id, name, description, category, tags[], content, variables(PromptVariable[]), version, status(draft/published), usageCount
- `PromptVariable`：name, type(string/number/boolean/text), description, defaultValue, required

**KnowledgeBase** (`types/knowledge.ts`)：
- `KnowledgeBase`：id, name, description, status(ready/indexing/error/empty), documentCount, segmentCount, vectorCount, storageSize, embeddingModel
- `Document`：id, fileName, fileType(pdf/docx/md/txt/html/csv), status(pending/processing/completed/failed), segmentCount, wordCount
- `Segment`：id, content, wordCount, tokenCount, keywords[], hitCount

**Tool** (`types/tool.ts`)：
- `Tool`：id, name, description, type(builtin/http_api/custom_function), status, callCount7d, successRate, avgLatency
- `ToolDetail`：extends Tool + config(HttpApiConfig | CustomFunctionConfig) + functionDefinition

**Conversation** (`types/conversation.ts`)：
- `Conversation`：id, agentId, agentName, turnCount, totalTokens, totalCost, satisfaction
- `ConversationTurn`：role(user/assistant), content, trace(TurnTrace)
- `TurnTrace`：steps[](receive/retrieval/tool_call/prompt_build/llm_call/response), inputTokens, outputTokens

**System** (`types/system.ts`)：
- `User`：id, username, name, email, roleId, roleName, status
- `Role`：id, name, description, permissions[], userCount, isSystem
- `Permission`：module, actions('view' | 'create' | 'edit' | 'delete' | 'publish')[]（旧 Mock 类型）
- `ApiKey`：id, name, key, permissions, status, rateLimit, callCount
- `AuditLog`：id, userId, action, module, targetId, detail, ipAddress
- `AlertRule`：id, name, condition(metric/operator/threshold/duration), status
- `SystemSettings`：systemName, defaultModel, defaultTemperature, smtpServer, ...

> 页面与后端 API 交互统一使用 snake_case 字段（如 `model_id`、`call_count_7d`、`success_rate`、`avg_latency`），见附录 H。

---

## 9. 接口与错误码约定

### 9.1 统一响应格式

```json
{ "code": 200, "message": "success", "data": {} }
```

分页响应：

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [...],
    "total": 100,
    "page": 1,
    "page_size": 20
  }
}
```

- HTTP 状态码仍返回 200（与项目现有 `BizException` 处理方式一致），业务结果以业务码判定（见 9.2 节）。
- 前端 `apiClient` 会自动提取 `response.data`，后端返回上述统一格式即可，前端拿到的就是 `data` 部分。
- 分页参数：`PageParams`（`page`、`page_size`、`keyword`）→ `PageResult<T>`（`items`、`total`、`page`、`page_size`）。
- 前端 Mock 层使用简化版分页结构（`PaginatedResponse<T>`：`{ data: T[], total, page, pageSize }`，以及 `ApiResponse<T>` 的 `code` 用 `0` 表示成功）；连接真实后端时以本节统一响应格式（`code: 200`、`data.items`）为准，`apiClient` 会自动把 `data` 提取出来。

### 9.2 业务码

| 业务码 | 场景 | 说明 |
|--------|------|------|
| `200` | 成功 | |
| `401` | 未登录 / token 过期 / token 无效 / 用户不存在 / 账号已禁用 | 前端清除 token 跳转登录 |
| `403` | 已登录但无权限执行该操作 | 前端提示“无权限”，不跳转登录 |
| `10001` | 验证码不存在或已过期 | 保持现状 |
| `10002` | 登录：用户不存在 | **只保留此含义**；验证码错误改为 `10005` |
| `10003` | 登录：密码错误 | 保持现状 |
| `10004` | 登录：用户已被禁用 | 保持现状 |
| `10005` | 验证码错误 | 新增；`captcha/service.py` 中错误的验证码由 `10002` 改为 `10005`（前端现仅展示 message，不受影响） |

> HTTP 状态码仍返回 200（与项目现有 `BizException` 处理方式一致）。

### 9.3 API 路由总览

| 前缀 | 模块 | 关键接口 |
|------|------|---------|
| `/api/v1/auth` | 认证 | `POST /login` |
| `/api/v1/captcha` | 验证码 | `GET /`（获取）、`POST /`（验证） |
| `/api/v1/users` | 用户 | 查询、创建、删除、`GET /me`、`GET /search`、`PUT /{id}/roles`（无修改接口） |
| `/api/v1/roles` | 角色 | CRUD、`GET /search`、`PUT /{id}/permissions` |
| `/api/v1/permissions` | 权限 | CRUD、`GET /search` |
| `/api/v1/providers` | 供应商 | CRUD、`POST /{id}/test` |
| `/api/v1/models` | 模型 | CRUD |
| `/api/v1/prompts` | Prompt | CRUD、版本、`POST /{id}/publish`、`POST /{id}/rollback` |
| `/api/v1/knowledge-bases` | 知识库 | CRUD、文档、分段、检索测试 |
| `/api/v1/tools` | 工具 | CRUD、`POST /{id}/test`、`POST /{id}/enable`、`POST /{id}/disable` |
| `/api/v1/agents` | Agent | CRUD、版本、`POST /{id}/start`、`POST /{id}/stop`、`POST /{id}/publish`、`POST /{id}/rollback` |
| `/health` | 健康检查 | `GET /health` |

> 所有业务路由统一挂载在 `/api/v1` 前缀下；`GET /health` 为应用根路径健康检查。各接口所需权限码见第 7 节。

### 9.4 前端 API 客户端约定

基于原生 `fetch` 封装的 `ApiClient` 类（`app/src/services/api/client.ts`）：

- 支持 `get`、`post`、`put`、`delete` 方法；GET 请求自动拼接 query params；
- 自动解析响应中的 `data` 字段；统一 `Content-Type: application/json`；
- **自动注入 `Authorization: Bearer <token>`**（从 `localStorage` 读取）；
- **401 自动跳转 `/login`**（token 过期处理）；业务错误码（`code !== 200`）自动抛出 `Error`；
- 本期新增：业务码 `403` 时不跳转登录，展示“无权限执行该操作”的错误提示（见 6.4 节）。

Token 管理通过 `tokenStorage` 工具统一操作：

```typescript
import { tokenStorage } from '@/services/api/client'
tokenStorage.set(token)   // 登录后存储
tokenStorage.get()        // 读取
tokenStorage.remove()     // 退出时清除
```

---

## 10. 非功能需求

- **向后兼容**：现有接口路径、请求体与响应字段保持不变；仅 `/api/v1/users/me` 增加字段。
- **安全性**：JWT 不携带权限信息；403 与 401 严格区分；密码仍使用 bcrypt 哈希；验证码仍由缓存校验。
- **实时性**：授权判断每次请求实时查询数据库（不缓存），角色/权限调整立即生效。
- **性能**：每次受保护请求按需加载用户角色与权限（SQLAlchemy `selectin` 预加载），在现有规模下可接受。
- **日志**：无权限访问记录日志（至少包含用户 ID、请求方法与路径、所需权限码），便于排查。
- **环境**：后端 Python 3.13 + FastAPI，本地 SQLite / 生产 MySQL 均需可用；无需新增依赖。

---

## 11. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| AC1 | 未登录访问受保护接口（如 `GET /api/v1/users`） | 返回业务码 `401` |
| AC2 | 登录异常场景（验证码不存在/已过期、验证码错误、用户不存在、密码错误、用户被禁用） | 分别返回对应业务码：`10001` / `10005` / `10002` / `10003` / `10004` |
| AC3 | 使用 `admin`（`is_superuser=true`）登录后调用任意受保护接口 | 全部放行 |
| AC4 | 普通用户仅拥有 `user:list` | `GET /api/v1/users` 成功；`POST /api/v1/users` 返回 `403` |
| AC5 | 角色拥有 `agent:*`（新库需先在权限管理页手动创建 `agent:*` 并分配给角色；老库已有通配记录） | 所有 `/api/v1/agents/**` 接口放行；`/api/v1/tools` 等未授权资源返回 `403` |
| AC6 | 运行时从角色移除某权限或移除用户角色 | 下一次请求立即按最新权限判断（无需重新登录） |
| AC7 | 已登录但无权限 | 返回业务码 `403`，不返回 `401` |
| AC8 | 白名单接口（登录、验证码、`/health`） | 不携带 token 也能正常访问 |
| AC9 | `GET /api/v1/users/me` | 返回含 `is_superuser`、`roles`、`permissions` 的当前用户信息 |
| AC10 | 前端：用仅有查看权限的账号登录 | 侧边栏仅显示有权限的菜单；创建/编辑/删除按钮不显示；直接访问无权限路由显示无权限提示；仅有 `provider:list` 时“模型管理”菜单可直达 `/models/providers` |
| AC11 | 前端：token 过期/失效 | 收到 401 后跳转登录页；收到 403 时仅提示无权限 |
| AC12 | 种子数据重复执行 `init_data.py` | 幂等：不重复插入权限，补齐缺失权限码；角色新建时写入默认绑定，老库仅将本次新插入的权限码绑定到 `admin` 角色 |

---

## 12. 实施范围（涉及文件，供计划参考）

| 文件 | 变更 |
|------|------|
| `src/core/deps.py`（或新增 `src/core/permissions.py`） | 新增 `require_permission(code)` 依赖与权限匹配逻辑 |
| `src/core/exceptions.py` | 新增 403 等业务错误码常量（如需要） |
| `src/modules/*/api.py` | 所有受保护接口补充 `Depends(require_permission("..."))`；`/users/me` 返回权限信息 |
| `src/modules/user/schema.py` | 扩展当前用户响应 schema（`is_superuser`、`roles`、`permissions`） |
| `init_data.py` | 补全 `PERM_DEFS` 与角色默认授权，保证幂等 |
| `app/src/services/`、`app/src/contexts/`（或登录态存放处） | 登录后拉取权限；提供权限判断工具 |
| `app/src/layouts/DashboardLayout.tsx`、路由与各业务页面 | 菜单、路由、按钮按权限控制 |
| `app/src/services/api/client.ts` | 处理 403 业务码提示（401 逻辑保留） |
| `test/` | 新增授权/认证相关测试 |

---

## 13. 附录 A：前端菜单与权限映射

| 菜单 / 路由 | 所需权限（满足其一即显示） |
|-------------|---------------------------|
| 工作台 `/` | 仅需登录 |
| Agent 管理 `/agents` | `agent:list` |
| 模型管理 `/models` | `model:list` 或 `provider:list`（见下方说明） |
| Prompt 管理 `/prompts` | `prompt:list` |
| 知识库管理 `/knowledge` | `knowledge:list` |
| 工具管理 `/tools` | `tool:list` |
| 对话日志 `/conversations` | 仅需登录（后端未实现，本期不做权限码） |
| 数据统计 `/analytics` | 仅需登录（后端未实现，本期不做权限码） |
| 系统管理 → 用户管理 `/system/users` | `user:list` |
| 系统管理 → 角色管理 `/system/roles` | `role:list` |
| 系统管理 → 权限管理 `/system/permissions` | `permission:list` |
| 其他系统管理子页（API Key/审计/告警/设置） | 仅需登录（后端未实现，本期不做权限码） |

**菜单显示补充规则**：

- “系统管理”父级菜单：其下至少有一个子菜单可见时才显示。
- “模型管理”菜单：`model:list` 或 `provider:list` 任一存在即显示；两者都有时点击进入 `/models`，且模型管理页面内的“供应商管理”入口需 `provider:list`；若只有 `provider:list` 没有 `model:list`，点击该菜单直接进入 `/models/providers`。

**路由级权限（对照 `app/src/App.tsx`）**：

| 路由 | 所需权限 |
|------|---------|
| `/agents`、`/agents/:id`、`/agents/:id/test`、`/agents/:id/versions`、`/agents/:id/monitor` | `agent:list` |
| `/agents/create` | `agent:create` |
| `/agents/:id/edit` | `agent:update` |
| `/models`、`/models/:id/test` | `model:list` |
| `/models/create` | `model:create` |
| `/models/:id/edit` | `model:update` |
| `/models/providers` | `provider:list` |
| `/prompts`、`/prompts/:id/versions` | `prompt:list` |
| `/prompts/create` | `prompt:create` |
| `/prompts/:id/edit` | `prompt:update` |
| `/knowledge`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments` | `knowledge:list` |
| `/knowledge/create` | `knowledge:create` |
| `/knowledge/:id/test` | `knowledge:test` |
| `/tools`、`/tools/:id` | `tool:list` |
| `/tools/create` | `tool:create` |
| `/system/users` | `user:list` |
| `/system/roles` | `role:list` |
| `/system/permissions` | `permission:list` |
| `/`、`/profile`、`/settings`、`/conversations/**`、`/analytics/**`、`/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` | 仅需登录 |

> 无权限直接访问上述路由时，展示“无权限访问”提示（或重定向到工作台 `/`），不渲染页面内容。路由守卫只校验表中该路由自身的权限码（例如访问 `/agents/create` 校验 `agent:create`），不额外要求 `agent:list`。

按钮级权限示例：

| 操作 | 所需权限码 |
|------|-----------|
| 新建用户 | `user:create` |
| 删除用户 | `user:delete` |
| 给用户分配角色 | `role:assign` |
| 新建/编辑/删除角色 | `role:create` / `role:update` / `role:delete` |
| 给角色分配权限 | `role:assign-permission` |
| 新建/编辑/删除权限 | `permission:create` / `permission:update` / `permission:delete` |
| 业务模块新建/编辑/删除/发布/回滚/测试按钮 | 对应模块权限码（见第 7 节） |

---

## 14. 附录 B：系统目录结构

```
chenguang-agent-platform/
├── .env / .env.example          # 后端环境变量
├── alembic.ini                  # Alembic配置
├── alembic/                     # 数据库迁移脚本
│   ├── env.py                   # 迁移环境（异步引擎）
│   └── versions/                # 迁移版本文件
├── requirements.txt             # Python依赖
├── start.bat                    # 一键启动脚本（须保持 GBK 编码 + CRLF 换行）
├── bootstrap_db.py              # 数据库引导：首次建库灌演示数据、迁移升级、异常时备份重建
├── init_data.py                 # 演示数据初始化（幂等，可重复执行）
├── wait_ready.py                # 轮询等待前后端就绪
├── docker/                      # 可选 Docker 服务
│   └── docker-compose.yaml      # MySQL / Redis / MinIO
├── docs/                        # 项目文档（PRD、设计文档、UI 原型）
├── src/                         # ===== 后端源码 =====
│   ├── main.py                  # FastAPI入口，注册路由/中间件/异常处理
│   ├── core/                    # 核心基础设施
│   │   ├── config.py            # 配置管理（pydantic-settings）
│   │   ├── base_model.py        # ORM基类（id + created_at + updated_at）
│   │   ├── base_repository.py   # 通用Repository（CRUD + 分页搜索）
│   │   ├── base_schema.py       # 通用响应Schema（ResponseSchema + PageResult）
│   │   ├── deps.py              # FastAPI依赖注入（get_current_user, PageParams）
│   │   ├── exceptions.py        # 业务异常 + 全局异常处理器
│   │   └── logger.py            # Loguru日志配置
│   ├── infra/                   # 基础设施
│   │   ├── database.py          # SQLAlchemy异步引擎 + 会话工厂
│   │   ├── redis_cache.py       # 缓存客户端（本地 fakeredis / 生产 Redis）
│   │   └── minio_client.py      # MinIO 对象存储客户端（知识库文档）
│   ├── middlewares/
│   │   └── logging.py           # 请求日志中间件
│   ├── modules/                 # ===== 业务模块（model/schema/repository/service/api 五件套；auth、captcha 为 api/schema/service 三件套） =====
│   │   ├── auth/                # 认证模块（api/schema/service）
│   │   ├── captcha/             # 验证码模块（api/schema/service）
│   │   ├── user/                # 用户模块
│   │   ├── role/                # 角色模块
│   │   ├── permission/          # 权限模块
│   │   ├── provider/            # 模型供应商模块
│   │   ├── model/               # 模型模块
│   │   ├── prompt/              # Prompt 模块
│   │   ├── knowledge/           # 知识库模块
│   │   ├── tool/                # 工具模块
│   │   └── agent/               # Agent 模块
│   └── utils/
│       ├── jwt_utils.py         # JWT编解码
│       └── password_utils.py    # bcrypt密码加密
├── app/                         # ===== 前端源码 =====
│   ├── .env.local               # 前端环境变量（VITE_USE_MOCK=false、VITE_API_BASE=http://localhost:8080/api/v1）
│   ├── package.json             # 前端依赖
│   ├── docs/                    # 前端设计文档（各模块详细设计）
│   └── src/
│       ├── main.tsx             # 入口
│       ├── App.tsx              # 路由定义
│       ├── layouts/
│       │   └── DashboardLayout.tsx  # 主布局（侧边栏+面包屑+内容区）
│       ├── components/          # 通用组件（AuthGuard、Pagination、Shadcn UI）
│       ├── hooks/               # 自定义Hooks
│       ├── pages/               # 页面组件（按模块分目录）
│       └── services/            # 数据服务层（Mock/API 切换）
└── README.md
```

---

## 15. 附录 C：后端架构详解

### 15.1 启动入口（`src/main.py`）

```python
# 启动命令
uvicorn src.main:app --port 8080 --reload
```

`create_app()` 函数中：
1. 创建 FastAPI 实例（title、version、debug、lifespan）；
2. 注册 `LoggingMiddleware`（请求耗时日志）与 CORS 中间件（允许 `http://localhost:3000`、`http://localhost:5173`）；
3. 注册全局异常处理器（`BizException` → 200 + 错误码，`Exception` → 500）；
4. 注册路由（11 个模块路由统一 `/api/v1` 前缀；路由总览见 9.3 节）；
5. `lifespan` 上下文管理器负责启动/关闭时的资源管理：初始化日志；启动时确保 MinIO 桶存在（失败仅记录错误日志，不阻塞启动）；关闭时释放数据库连接池；
6. 健康检查：`GET /health`（返回 `{"status": "ok"}`，能访问通即代表应用启动）。

### 15.2 分层架构（每个模块统一结构）

```
modules/<module_name>/
├── api.py          # 路由层：接收请求 → 调用Service → 封装ResponseSchema返回
├── service.py      # 业务层：业务逻辑 + 校验 → 调用Repository
├── repository.py   # 数据层：继承BaseRepository，提供特定查询方法
├── model.py        # ORM模型：继承BaseModel（自带id/created_at/updated_at）
└── schema.py       # Pydantic模型：请求体(Create/Update) + 响应体(Read)
```

**依赖注入链**：

```
API层 ← Depends(get_xxx_service)
  └── Service ← __init__(db: AsyncSession)
        └── Repository ← __init__(Model, db)
              └── BaseRepository（通用CRUD + 分页搜索）
```

### 15.3 核心基类

**BaseModel** (`src/core/base_model.py`)：
- 所有 ORM 模型继承此类
- 自带字段：`id`(BigInteger, 自增主键)、`created_at`、`updated_at`（数据库自动维护）

**BaseRepository** (`src/core/base_repository.py`)：
- 泛型类 `BaseRepository[T]`，T 必须是 BaseModel 子类
- 提供：`get_by_id`、`get_all`、`create`、`update`、`delete`、`delete_by_id`
- 核心方法 `get_page(offset, limit, keyword, search_fields)` → 通用分页 + 模糊搜索

**ResponseSchema** (`src/core/base_schema.py`)：

```python
class ResponseSchema(BaseModel, Generic[T]):
    code: int = 200
    message: str = "success"
    data: Optional[T] = None

class PageResult(BaseModel, Generic[T]):
    items: list[T] = []
    total: int = 0
    page: int = 1
    page_size: int = 20
```

### 15.4 认证与授权机制

1. **登录流程**：`POST /api/v1/auth/login` —— 前端提交 `{username, password, captcha_key, captcha_code}`；后端先校验验证码（缓存存储，5 分钟过期），再校验用户名/密码（bcrypt），成功返回 JWT token（默认 30 分钟有效期，HS256）。接口契约与错误码以 6.1.2 节为准。
2. **接口鉴权**：通过 `Depends(get_current_user)` 注入 —— 从 `Authorization: Bearer <token>` 提取 token，解码 JWT 获取用户 ID（`sub`），查询数据库返回完整 User 对象（含角色信息，`lazy="selectin"` 立即加载）；失败返回 401 类业务码（见 6.1.3 节）。
3. **授权（本期新增）**：在受保护路由上以 `Depends(require_permission("资源:动作"))` 声明所需权限码；依赖内部完成登录校验、超级管理员放行、权限码精确/通配匹配与 403 抛出（见 6.2 节）。
4. **验证码**：`GET /api/v1/captcha` —— 生成 4 位随机字符 + UUID key，存入缓存（`captcha:{uuid}` → code，5 分钟过期），返回 base64 图片 + key。

### 15.5 配置管理

通过 `.env` 文件 + `pydantic-settings` 管理，`core/config.py:get_settings()` 为 `lru_cache` 单例：

```env
APP_NAME=辰光Agent
APP_ENV=dev
APP_DEBUG=true
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=123456
DB_NAME=chenguang
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=123456
REDIS_DB=0
LOG_LEVEL=DEBUG
LOG_DIR=logs

# MinIO / 文件存储（可选）
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=knowledge-docs
MINIO_SECURE=false
# STORAGE_BACKEND=auto   # auto=自动探测MinIO（不可用时降级本地）/ local / minio
LOCAL_STORAGE_DIR=storage
```

- **数据库**：本地开发直接使用 SQLite 文件库（`config.py:DATABASE_URL` 返回 `sqlite+aiosqlite:///./chenguang.db`）；`docker/docker-compose.yaml` 提供可选的 MySQL/Redis/MinIO 真实服务；生产 MySQL 连接串格式为 `mysql+asyncmy://{user}:{password}@{host}:{port}/{db}?charset=utf8mb4`。
- **缓存**：`infra/redis_cache.py` 本地使用 fakeredis 内存实现（接口与 Redis 一致），生产切换真实 Redis。
- **文件存储**：`STORAGE_BACKEND` 取值 `auto`（自动探测 MinIO，不可用时降级本地目录）/ `local` / `minio`；本地目录 `LOCAL_STORAGE_DIR`（默认 `storage`），MinIO 桶 `MINIO_BUCKET`（默认 `knowledge-docs`）。

### 15.6 数据库迁移（Alembic）

```bash
# 生成迁移脚本
alembic revision --autogenerate -m "描述本次变更"
# 执行迁移
alembic upgrade head
# 回滚
alembic downgrade -1
```

- `alembic/env.py` 已配置异步引擎（复用 `settings.DATABASE_URL`）；新增 ORM 模型需在 `alembic/env.py` 中导入。
- `bootstrap_db.py` 负责首次建库灌演示数据、迁移升级、异常时备份重建（备份为 `chenguang.db.bak_<时间戳>`）；`init_data.py` 幂等写入演示数据，演示账号 `admin` / `123456`。

---

## 16. 附录 D：前端架构详解

### 16.1 技术栈

| 类别 | 技术 | 版本 |
|------|------|------|
| 框架 | React + TypeScript | React 19, TS 5.9 |
| 构建 | Vite | 7.x |
| 路由 | React Router | v7 |
| UI组件库 | Shadcn UI (Radix UI) | 最新 |
| 样式 | Tailwind CSS | v4 |
| 图标 | Lucide React | 最新 |
| 状态管理 | React useState（无全局状态库） | - |
| HTTP客户端 | 原生 fetch 封装 | - |

### 16.2 启动方式

```bash
cd app
npm install
npm run dev          # 本机执行策略禁用 npm.ps1 时用 npm.cmd run dev
```

环境变量（`app/.env.local` 当前配置）：`VITE_USE_MOCK=false`、`VITE_API_BASE=http://localhost:8080/api/v1`。
`services/config.ts` 中 `USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'`（仅显式为 `'false'` 时关闭 Mock），`API_BASE` 缺省值为 `http://localhost:8080/api`。Mock 模式即前端自带数据、无需后端；连接真实后端时使用上述 `.env.local` 配置。

> 注意：`API_BASE` 的代码缺省值 `http://localhost:8080/api` 不含 `/v1` 前缀，而后端路由统一挂载在 `/api/v1` 下；因此连接真实后端必须通过 `VITE_API_BASE` 指定为 `http://localhost:8080/api/v1`（当前 `.env.local` 已如此配置）。

### 16.3 路由结构（`App.tsx`）

```
/login                          → Login（独立页面，无侧边栏）
/                               → DashboardLayout 包裹（AuthGuard 保护）
  ├── /                         → Dashboard（工作台）
  ├── /profile                  → Profile（个人信息）
  ├── /settings                 → Settings（个人设置）
  ├── /agents                   → AgentList
  ├── /agents/create            → AgentCreate
  ├── /agents/:id               → AgentDetail
  ├── /agents/:id/edit          → AgentCreate（复用）
  ├── /agents/:id/test          → AgentTest
  ├── /agents/:id/versions      → AgentVersions
  ├── /agents/:id/monitor       → AgentMonitor
  ├── /models                   → ModelList
  ├── /models/create            → ModelCreate
  ├── /models/:id/edit          → ModelCreate（复用）
  ├── /models/:id/test          → ModelTest
  ├── /models/providers         → ModelProviders
  ├── /prompts                  → PromptList
  ├── /prompts/create           → PromptCreate
  ├── /prompts/:id/edit         → PromptCreate（复用）
  ├── /prompts/:id/versions     → PromptVersions
  ├── /knowledge                → KnowledgeList
  ├── /knowledge/create         → KnowledgeCreate
  ├── /knowledge/:id            → KnowledgeDetail
  ├── /knowledge/:id/documents  → KnowledgeDocuments
  ├── /knowledge/:id/segments   → KnowledgeSegments
  ├── /knowledge/:id/test       → KnowledgeTest
  ├── /tools                    → ToolList
  ├── /tools/create             → ToolCreate
  ├── /tools/:id                → ToolDetail
  ├── /conversations            → ConversationList
  ├── /conversations/:id        → ConversationDetail
  ├── /analytics                → AnalyticsUsage
  ├── /analytics/costs          → AnalyticsCosts
  ├── /analytics/evaluation     → AnalyticsEvaluation
  ├── /system/users             → SystemUsers
  ├── /system/roles             → SystemRoles
  ├── /system/permissions       → SystemPermissions
  ├── /system/api-keys          → SystemApiKeys
  ├── /system/audit             → SystemAudit
  ├── /system/alerts            → SystemAlerts
  ├── /system/settings          → SystemSettings
  └── *                         → “页面开发中...”占位
```

> 各路由所需权限码见附录 A「路由级权限」表。

### 16.4 数据服务层（核心设计）

这是前端最重要的架构设计——**Mock/API 无缝切换**。

```
app/src/services/
├── config.ts              # USE_MOCK 开关 + API_BASE
├── agent.ts               # 对外暴露：export const agentService = USE_MOCK ? mock : api
├── model.ts               # 同上模式
├── prompt.ts
├── knowledge.ts
├── tool.ts
├── conversation.ts
├── analytics.ts
├── dashboard.ts
├── system.ts
├── auth.ts                # 认证服务（Mock/API 切换入口）
├── types/                 # TypeScript类型定义（所有接口的数据结构）
│   ├── common.ts          # ApiResponse, PaginatedResponse, PaginationParams
│   ├── agent.ts           # Agent, AgentConfig, AgentVersion, AgentStats
│   ├── model.ts           # Model, ModelProvider, ModelCapability
│   ├── prompt.ts          # Prompt, PromptVariable, PromptVersion
│   ├── knowledge.ts       # KnowledgeBase, Document, Segment, RetrievalResult
│   ├── tool.ts            # Tool, ToolDetail, HttpApiConfig, FunctionDefinition
│   ├── conversation.ts    # Conversation, ConversationTurn, TurnTrace
│   ├── analytics.ts       # AnalyticsOverview, DailyStats, CostAnalysis, Evaluation
│   ├── dashboard.ts       # DashboardStats, TrendData, AgentRanking, Alert
│   └── system.ts          # User, Role, Permission, ApiKey, AuditLog, AlertRule
├── mock/                  # Mock实现（带模拟延迟，内存数据操作）
│   ├── agent.ts
│   ├── model.ts
│   ├── auth.ts            # Mock 认证服务（前端自生成验证码）
│   ├── ...
│   └── data/              # Mock静态数据（中文内容，15-20条/列表）
└── api/                   # 真实API实现（调用apiClient）
    ├── client.ts          # fetch封装（GET/POST/PUT/DELETE，自动解析data字段）
    ├── agent.ts
    ├── model.ts
    ├── auth.ts            # 真实认证接口（captcha、login）
    └── ...
```

**切换原理**：

```typescript
// services/config.ts
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080/api'

// services/agent.ts（每个模块都是这个模式）
import { USE_MOCK } from './config'
import { mockAgentService } from './mock/agent'
import { apiAgentService } from './api/agent'
export const agentService = USE_MOCK ? mockAgentService : apiAgentService
```

**页面调用方式**（所有页面统一）：

```typescript
import { agentService } from '@/services/agent'
const data = await agentService.getAgentList({ page: 1, pageSize: 20 })
```

### 16.5 API客户端 (`services/api/client.ts`)

基于原生 `fetch` 封装的 `ApiClient` 类，其完整约定（token 注入、401/403 业务码处理、响应 `data` 解析等）见 9.4 节。

Token 管理通过 `tokenStorage` 工具统一操作：

```typescript
import { tokenStorage } from '@/services/api/client'
tokenStorage.set(token)   // 登录后存储
tokenStorage.get()        // 读取
tokenStorage.remove()     // 退出时清除
```

### 16.6 认证服务 (`services/auth.ts`)

认证服务统一管理登录/登出/验证码：

```typescript
import { authService } from '@/services/auth'

// 获取验证码（返回 { key, image } ）
const captcha = await authService.getCaptcha()

// 登录（成功后自动存储 token）
await authService.login({ username, password, captcha_key, captcha_code })

// 退出（清除 token）
authService.logout()

// 检查是否已登录
authService.isLoggedIn()
```

Mock 模式下：验证码前端自生成（4 位随机字符），登录不校验密码强度，直接生成 mock token。

### 16.7 主布局 (`layouts/DashboardLayout.tsx`)

- 左侧固定侧边栏：导航菜单（工作台/Agent管理/模型管理/...）+ 系统管理子菜单
- 顶部面包屑导航（根据路由自动生成）
- 右上角用户头像下拉菜单（个人信息/设置/退出）
- 内容区通过 `<Outlet />` 渲染子路由
- （本期新增）菜单按权限码显示/隐藏，见 6.4 节与附录 A

### 16.8 页面组件结构

每个模块的页面文件位于 `app/src/pages/<module>/`，通过 `index.ts` 统一导出：

```typescript
// pages/agent/index.ts
export { default as AgentList } from './List'
export { default as AgentCreate } from './Create'
export { default as AgentDetail } from './Detail'
// ...
```

页面组件的通用模式：
1. `useState` 管理本地状态
2. `useEffect` 中调用 service 加载数据
3. 使用 Shadcn UI 组件（Card, Table, Badge, Button 等）构建UI
4. 列表页支持搜索、筛选、分页
5. 详情页支持编辑、删除确认对话框

---

## 17. 附录 E：开发约定与规范

### 17.1 后端开发规范

**新增业务模块的标准步骤**：
1. 在 `src/modules/` 下创建模块目录
2. 创建 `model.py`（继承 `BaseModel`）
3. 创建 `schema.py`（Pydantic: XxxCreate, XxxUpdate, XxxRead）
4. 创建 `repository.py`（继承 `BaseRepository[Model]`，定义 `SEARCH_FIELDS`）
5. 创建 `service.py`（注入 Repository，实现业务逻辑）
6. 创建 `api.py`（定义路由，通过 `Depends` 注入 Service；受保护接口声明 `Depends(require_permission("资源:动作"))`，见 6.2 节）
7. 在 `src/main.py` 中注册路由：`app.include_router(router, prefix="/api/v1")`
8. 在 `alembic/env.py` 中导入新模型
9. 执行 `alembic revision --autogenerate -m "xxx"` + `alembic upgrade head`

**API 响应格式与分页响应**：见 9.1 节（统一响应格式 `{"code": 200, "message": "success", "data": ...}`）。

**业务异常**：

```python
raise BizException(code=10001, message="验证码不存在或已过期")
# 返回 HTTP 200，body: {"code": 10001, "message": "...", "data": null}
```

### 17.2 前端开发规范

**新增页面的标准步骤**：
1. 在 `app/src/pages/<module>/` 下创建页面组件
2. 在 `index.ts` 中导出
3. 在 `App.tsx` 中添加路由
4. 在 `DashboardLayout.tsx` 中添加导航菜单项（如需要）

**新增服务接口的标准步骤**：
1. 在 `services/types/<module>.ts` 中定义类型
2. 在 `services/mock/<module>.ts` 中实现Mock版本
3. 在 `services/api/<module>.ts` 中实现API版本
4. 在 `services/<module>.ts` 中做 Mock/API 切换导出

**文件命名**：
- 页面组件：PascalCase（`AgentList.tsx`）
- 服务文件：camelCase（`agent.ts`）
- 类型文件：camelCase（`agent.ts`）

**路径别名**：`@/` 映射到 `app/src/`

---

## 18. 附录 F：环境搭建与关键依赖

### 18.1 后端

```bash
# 1. 创建Python环境
conda create -n chenguang python=3.13
conda activate chenguang

# 2. 安装依赖
pip install -r requirements.txt

# 3. 配置环境变量
cp .env.example .env

# 4. 执行数据库迁移
alembic upgrade head

# 5. 启动
uvicorn src.main:app --port 8080 --reload
```

也可直接运行根目录 `start.bat` 一键启动（创建虚拟环境 → 安装前后端依赖 → 准备数据库 → 启动前后端 → 打开浏览器；数据库 SQLite、缓存 fakeredis；默认账号 `admin` / `123456`）。

### 18.2 前端

```bash
cd app
npm install
npm run dev    # 访问 http://localhost:5173
```

当前 `app/.env.local` 已配置 `VITE_USE_MOCK=false`、`VITE_API_BASE=http://localhost:8080/api/v1`；本机执行策略禁用 `npm.ps1` 时使用 `npm.cmd run dev`。

### 18.3 健康检查

- 后端：`GET http://localhost:8080/health`
- 前端：浏览器访问 `http://localhost:5173`

### 18.4 常用开发命令

| 任务 | 命令 |
|------|------|
| 一键启动（前后端+数据库） | `start.bat` |
| 后端开发服务器 | `uvicorn src.main:app --port 8080 --reload` |
| 前端开发服务器 | `cd app && npm run dev`（或 `npm.cmd run dev`） |
| 前端构建 | `cd app && npm run build` |
| 前端代码检查 | `cd app && npm run lint` |
| 运行后端测试 | `pytest` |
| 运行单个测试 | `pytest test/test_jwt.py::test_encode_jwt` |
| 生成数据库迁移 | `alembic revision --autogenerate -m "msg"` |
| 应用数据库迁移 | `alembic upgrade head` |
| 启动可选基础设施 | `docker compose -f docker/docker-compose.yaml up -d` |

### 18.5 关键依赖清单

**后端 (Python)**：

| 包 | 用途 |
|---|---|
| fastapi | Web框架 |
| uvicorn | ASGI服务器 |
| sqlalchemy | 异步ORM |
| aiosqlite | 本地 SQLite 异步驱动（免 Docker） |
| asyncmy | MySQL 异步驱动（生产可选） |
| alembic | 数据库迁移 |
| pydantic / pydantic-settings | 数据校验 / 配置管理 |
| redis | 异步Redis客户端 |
| fakeredis | 本地内存 Redis 实现（免 Docker） |
| minio | 对象存储客户端（知识库文档） |
| PyJWT | JWT编解码 |
| bcrypt | 密码加密 |
| captcha + pillow | 图片验证码生成 |
| loguru | 日志 |
| pytest / pytest-asyncio | 测试 |

**前端 (Node.js)**：

| 包 | 用途 |
|---|---|
| react / react-dom | UI框架 |
| react-router-dom | 路由 |
| radix-ui | 无样式UI原语（Shadcn底层） |
| tailwindcss | 原子CSS |
| lucide-react | 图标库 |
| class-variance-authority + clsx + tailwind-merge | 样式工具 |
| vite | 构建工具 |
| typescript | 类型系统 |

---

## 19. 附录 G：设计文档索引

前端详细设计文档位于 `app/docs/`：

| 文件 | 内容 |
|------|------|
| `00-架构总览.md` | 系统架构、路由、技术栈、数据服务层设计、开发约定 |
| `01-工作台.md` | Dashboard数据大盘设计 |
| `02-Agent管理.md` | Agent全生命周期管理设计 |
| `03-模型管理.md` | 模型和供应商管理设计 |
| `04-Prompt管理.md` | Prompt工程化管理设计 |
| `05-知识库管理.md` | RAG知识库全流程设计 |
| `06-工具管理.md` | 工具注册和编排设计 |
| `07-对话日志.md` | 对话记录和链路追踪设计 |
| `08-数据统计.md` | 用量、费用、效果评估设计 |
| `09-系统管理.md` | 用户、角色、安全、审计设计 |
| `10-API接口规范.md` | 完整接口定义、Mock层设计、切换方案 |

其他项目文档：

- `docs/prd/`：产品需求文档（本文件 `PROJECT_SPEC_V3.md` 等）
- `docs/design/plans/`：各模块开发计划书（architecture / database / rbac / agent / model / provider / prompt / knowledge / tool / platform-pages / ui-prototype 共 11 份）
- `docs/design/ui/ChenguangAgentDesign.md`：UI 设计说明
- `docs/ui/`：UI 原型页面（v1_dashboard ~ v9_system）

---

## 20. 附录 H：历史变更记录

> 以下为 V1 时期的变更记录，按原文保留；其中涉及的历史表述（如接口前缀）可能与现状不同，以正文为准。

### 2026-03-19 — 前端对接真实后端（认证 + 系统管理）

**涉及文件**：

| 文件 | 变更内容 |
|------|---------|
| `app/src/services/api/client.ts` | 重写：自动注入 JWT token、401 自动跳转登录、业务错误码处理 |
| `app/src/services/api/auth.ts` | 新增：对接 `/api/v1/captcha`、`/api/v1/auth/login` |
| `app/src/services/mock/auth.ts` | 新增：Mock 认证服务（前端自生成验证码） |
| `app/src/services/auth.ts` | 新增：Mock/API 切换入口 |
| `app/src/services/api/system.ts` | 重写：对接真实后端用户/角色/权限 CRUD 接口 |
| `app/src/services/system.ts` | 更新：导出真实后端类型 |
| `app/src/components/AuthGuard.tsx` | 新增：路由守卫，未登录跳转 `/login` |
| `app/src/App.tsx` | 更新：所有受保护路由包裹 `AuthGuard` |
| `app/src/pages/Login.tsx` | 重写：对接真实验证码图片 + 登录接口，Mock 模式兼容 |
| `app/src/pages/system/Users.tsx` | 重写：支持真实后端分页搜索、创建用户、分配角色 |
| `app/src/pages/system/Roles.tsx` | 重写：支持真实后端 CRUD、分配权限 |
| `app/src/layouts/DashboardLayout.tsx` | 更新：退出登录调用 `authService.logout()` |

**接口对应关系**：

| 功能 | 前端调用 | 后端接口 |
|------|---------|---------|
| 获取验证码 | `authService.getCaptcha()` | `GET /api/v1/captcha` |
| 用户登录 | `authService.login(...)` | `POST /api/v1/auth/login` |
| 用户列表（分页） | `apiSystemService.getUsers(...)` | `GET /api/v1/users/search` |
| 创建用户 | `apiSystemService.createUser(...)` | `POST /api/v1/users` |
| 删除用户 | `apiSystemService.deleteUser(id)` | `DELETE /api/v1/users/{id}` |
| 分配用户角色 | `apiSystemService.assignUserRoles(...)` | `PUT /api/v1/users/{id}/roles` |
| 角色列表 | `apiSystemService.getRoles()` | `GET /api/v1/roles/` |
| 创建角色 | `apiSystemService.createRole(...)` | `POST /api/v1/roles` |
| 更新角色 | `apiSystemService.updateRole(...)` | `PUT /api/v1/roles/{id}` |
| 删除角色 | `apiSystemService.deleteRole(id)` | `DELETE /api/v1/roles/{id}` |
| 分配角色权限 | `apiSystemService.assignRolePermissions(...)` | `PUT /api/v1/roles/{id}/permissions` |
| 权限列表 | `apiSystemService.getPermissions()` | `GET /api/v1/permissions/` |
| 创建权限 | `apiSystemService.createPermission(...)` | `POST /api/v1/permissions` |
| 更新权限 | `apiSystemService.updatePermission(...)` | `PUT /api/v1/permissions/{id}` |
| 删除权限 | `apiSystemService.deletePermission(id)` | `DELETE /api/v1/permissions/{id}` |

**切换到真实后端**：

```bash
cd app
VITE_USE_MOCK=false VITE_API_BASE=http://localhost:8080/api npm run dev
```

### 2026-03-20 — 业务模块页面全面对接新API类型

**涉及文件**：

| 文件 | 变更内容 |
|------|---------|
| `app/src/pages/agent/Create.tsx` | 重写：支持创建/编辑模式，使用 snake_case 字段（`model_id`, `config.system_prompt` 等），加载已有 Agent 数据回填 |
| `app/src/pages/agent/Detail.tsx` | 重写：使用 `AgentRead` 类型，展示 `call_count_7d`/`success_rate`，内嵌版本历史列表 |
| `app/src/pages/agent/Versions.tsx` | 重写：调用真实 `getAgentVersions` + `rollbackAgent` API，支持回滚操作 |
| `app/src/pages/prompt/Create.tsx` | 重写：支持创建/编辑/发布，使用 `PromptVariableSchema` 类型，变量管理 + 预览 |
| `app/src/pages/prompt/Versions.tsx` | 重写：调用真实 `getPromptVersions` + `rollbackPrompt` API，点击版本查看内容 |
| `app/src/pages/knowledge/Create.tsx` | 重写：调用真实 `createKnowledgeBase` API，创建后跳转详情页 |
| `app/src/pages/tool/Create.tsx` | 重写：调用真实 `createTool` API，自动生成 `function_definition` |
| `app/src/pages/tool/Detail.tsx` | 重写：使用 `ToolRead` 类型，展示统计数据，支持 JSON 参数测试工具 |

**关键变化**：
- 所有页面不再引用旧 `@/services/types/` 目录下的类型，改用各模块 API 服务导出的类型
- 字段名全部改为 snake_case（`model_id`, `call_count_7d`, `success_rate`, `avg_latency` 等）
- 版本管理页面（Agent/Prompt）均支持真实回滚操作
- Tool Detail 支持 JSON 格式参数输入并调用 `testTool` API

### 2026-03-19（二）— 用户/角色/权限分页 + 权限管理完整页面

**变更内容**：

| 文件 | 变更内容 |
|------|---------|
| `app/src/components/Pagination.tsx` | 新增：通用分页组件，支持省略号、页码跳转 |
| `app/src/pages/system/Users.tsx` | 重写：加入分页（PAGE_SIZE=10），搜索时自动重置页码 |
| `app/src/pages/system/Roles.tsx` | 重写：加入分页，支持关键词搜索，编辑/删除/分配权限 |
| `app/src/pages/system/Permissions.tsx` | 新增：权限完整 CRUD 页面，含分页、模块分类标签、创建/编辑/删除弹窗 |
| `app/src/pages/system/index.ts` | 更新：导出 `SystemPermissions` |
| `app/src/App.tsx` | 更新：注册 `/system/permissions` 路由 |
| `app/src/layouts/DashboardLayout.tsx` | 更新：侧边栏加入「权限管理」菜单项 |
| `app/src/services/mock/system.ts` | 更新：新增 `getRolesPaged`、`getPermissionsPaged`、`createPermission`、`updatePermission`、`deletePermission` |
| `app/src/services/mock/data/system.ts` | 更新：新增 25 条 `mockPermissions` 数据 |

**分页组件使用方式**：

```tsx
import Pagination from '@/components/Pagination'

<Pagination page={page} total={total} pageSize={10} onChange={setPage} />
```

**权限页面功能**：
- 列表展示：ID、模块标签（颜色区分）、权限编码（code 格式）、名称、描述
- 搜索：按编码/名称关键词过滤，搜索时自动回到第1页
- 创建：填写编码（格式建议 `模块:操作`）、名称、描述
- 编辑：可修改名称和描述（编码不可改）
- 删除：二次确认，提示影响范围
- 统计卡片：总权限数 + 当前页前3个模块的权限数

### 2026-03-20（二）— 知识库管理完整功能（MinIO + 配置 + 分段预览）

**涉及文件**：

| 文件 | 变更内容 |
|------|---------|
| `app/src/services/api/knowledge.ts` | 扩展类型：`KnowledgeBaseRead` 新增分段策略/检索策略字段；`DocumentRead` 新增 `minio_path`；新增 `KnowledgeBaseConfig`、`RetrievalTestResult` 类型；新增 `updateKnowledgeBaseConfig`、`retryDocument`、`getDocumentSegments`、`testRetrieval` 接口 |
| `app/src/services/mock/knowledge.ts` | 对应补充所有新接口的 Mock 实现 |
| `app/src/services/knowledge.ts` | 重新导出新类型和方法 |
| `app/src/pages/knowledge/Create.tsx` | 重写：左右两栏，左=基本信息+Embedding，右=分段策略+检索策略 |
| `app/src/pages/knowledge/Detail.tsx` | 重写：文档管理Tab（表格+分页+Sheet分段预览）、概览Tab、配置Tab（可编辑） |
| `app/src/pages/knowledge/Documents.tsx` | 重写：文档列表分页，"查看分段"打开 Sheet 抽屉，支持重试失败文档 |
| `app/src/pages/knowledge/Segments.tsx` | 重写：新增文档下拉过滤，支持 `document_id` 参数 |
| `app/src/pages/knowledge/Test.tsx` | 重写：左右两栏，调用真实 `testRetrieval` API |
| `app/docs/知识库后端开发流程.md` | 新增：后端完整开发流程文档（MinIO、异步分段处理、pgvector） |

**新增 API 接口**：

| 接口 | 说明 |
|------|------|
| `PUT /knowledge-bases/{id}/config` | 更新分段策略/检索策略配置 |
| `POST /knowledge-bases/{kb_id}/documents/{doc_id}/retry` | 重试失败文档 |
| `GET /knowledge-bases/{kb_id}/documents/{doc_id}/segments` | 按文档查询分段 |
| `GET /knowledge-bases/{kb_id}/segments?document_id=` | 按文档过滤分段 |
| `POST /knowledge-bases/{kb_id}/retrieval-test` | 检索测试 |

