# RBAC（认证 + 授权）模块实施计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为辰光Agent平台补齐 RBAC 完整闭环：登录认证、接口级权限校验、`/users/me` 权限返回、种子数据幂等、前端菜单/路由/按钮权限控制，并通过 PRD V2 全部验收项。

**Architecture:** 沿用现有 `Users —M:N→ Roles —M:N→ Permissions` 数据模型（不改表）。认证由 `get_current_user` 解析 JWT 并查询用户；授权由新增依赖工厂 `require_permission(code)` 在每次请求时实时从数据库聚合权限码并匹配（精确或 `资源:*` 通配，超级管理员放行，不满足抛业务码 403）；前端登录后拉取 `/users/me` 权限集合，通过 Context + 权限工具统一驱动菜单、路由与按钮。

**Tech Stack:** FastAPI 依赖注入、SQLAlchemy 2.0 异步关系预加载（`lazy="selectin"`）、PyJWT、bcrypt、React Context、Vitest 未引入（后端 pytest + pytest-asyncio 测试）。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`（全文）；关联计划：`architecture-plan.md`、`database-plan.md`、`ui-prototype-plan.md`、各业务模块计划书。

## Global Constraints

- 前后端分离、仅 PC 端；不做移动端（鸿蒙/Android/iOS）与微信小程序；前端 React 生态，后端 Python + FastAPI + SQLAlchemy + Pydantic。
- **不改表结构**；`users.is_superuser` 字段直接参与授权判断。
- **权限不写入 JWT**：JWT payload 仅含 `sub`（用户 ID 字符串）、`username`、`email`；HS256，默认 30 分钟有效。
- **实时授权**：权限判断不缓存，每次请求按最新角色/权限计算结果。
- **401 vs 403**：未登录/token 无效/过期/用户不存在/账号禁用 → `401`；已登录但无权限 → `403`，不得返回 401。
- 统一响应：HTTP 200 + `{"code": ..., "message": ..., "data": ...}`。
- 错误码：`10001` 验证码不存在或过期、`10002` 登录用户不存在、`10003` 密码错误、`10004` 账号禁用、`10005` 验证码错误（新增，替换原 10002）。
- 权限码目录只写细粒度权限码（`资源:动作`），不再写入通配记录，但匹配逻辑必须兼容老库通配记录；`user:update` 保留为预留权限码（无对应接口）。
- 种子数据 `init_data.py` 必须幂等，遵守 PRD 7.5 实现决定。
- 后端不新增第三方依赖；本计划书不编写实现代码。

## Review Focus

- **通配匹配边界**：权限码约定为两段式 `资源:动作`；`agent:*` 必须匹配 `agent:create`、`agent:publish` 等，但不得匹配 `agent` 或 `agentx:list`（前缀不同）。
- **权限回收即时生效**：移除用户角色或从角色移除权限后，下一次请求立即 403，不能依赖重新登录或旧 token。
- **超级管理员**：`is_superuser=true` 用户即使没有任何角色也放行全部受保护接口；`/users/me` 返回数据库中全部权限码。
- **已登录无权限返回 403 而非 401**：否则前端会清除 token 跳转登录页。
- **老库升级**：重复执行种子脚本不重复插入权限、不重新授予管理员已手工移除的权限、不改动 `operator` 的已有绑定。
- **前端权限与后端规则一致**：前端 `hasPermission` 同样支持精确匹配、`资源:*` 通配和 `is_superuser`，避免只按字符串相等判断导致通配角色菜单被隐藏。

---

## 1. 现状与差距

| 项 | 现状 | V2 要求 |
|----|------|---------|
| 登录接口 | `POST /api/v1/auth/login` 已实现验证码 + 密码 + JWT | 修正验证码错误码为 10005；明确契约 |
| `get_current_user` | `src/core/deps.py` 已实现解析 JWT、查用户、校验 `is_active` | 统一返回 401 类业务码；被受保护接口普遍使用 |
| 授权依赖 | 不存在 | 新增 `require_permission(code)` |
| 接口保护 | 用户/角色/权限及业务接口大多未要求登录或未校验权限 | 除白名单与 `/users/me` 外全部声明权限码 |
| `is_superuser` | 字段存在但未参与判断 | 放行全部权限校验 |
| `/users/me` | 返回 `UserRead`（`id`、`username`、`email`、`is_active`） | 新增 `is_superuser`、`roles`、`permissions` |
| 权限码数据 | `init_data.py` 仅 12 条（含通配） | 补全 48 条细粒度权限码（含预留 `user:update`）并幂等同步 |
| 前端 | `AuthGuard` 仅判断是否登录 | 菜单/路由/按钮权限控制，401 跳转、403 提示 |

## 2. RBAC 模型与判定规则

```
Users ──M:N(user_roles)──> Roles ──M:N(role_permissions)──> Permissions
```

- 用户有效权限 = 该用户所有角色关联的权限码去重集合。
- 判定顺序：
  1. `get_current_user` 校验登录态，失败抛 `BizException(401, ...)`；
  2. `user.is_superuser` 为真 → 放行；
  3. 聚合用户角色权限码（依赖 `User.roles` 与 `Role.permissions` 的 `selectin` 预加载）；
  4. 匹配规则：
     - 精确：存在 `perm.code == required`；
     - 通配：存在形如 `<资源>:*` 的权限码且 `required` 以 `<资源>:` 开头（权限码约定为两段式 `资源:动作`，例如 `agent:*` 覆盖 `agent:create`、`agent:publish`，不匹配 `agentx:list`）；
     - 任一满足放行；
  5. 不满足：记录警告日志（用户 ID、请求方法、请求路径、所需权限码），抛出 403 业务异常，消息"无权限执行该操作"。
- 判定结果不缓存；JWT 不携带权限。

### 2.1 RBAC 局部数据库设计（概念模型 + 物理模型）

全局 15 张表的完整设计见 `database-plan.md`；本模块涉及 5 张表，局部模型如下。

概念模型（类图）：

```mermaid
classDiagram
    class User {
        +id
        +username
        +email
        +hashed_password
        +is_active
        +is_superuser
        +last_login
        +roles: Role[]
        +has_permission(code) bool
    }
    class Role {
        +id
        +code
        +name
        +description
        +permissions: Permission[]
    }
    class Permission {
        +id
        +code
        +name
        +description
    }
    User "1" --> "*" Role : 拥有(user_roles)
    Role "1" --> "*" Permission : 授予(role_permissions)
```

物理模型（ER 图）：

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : "拥有"
    ROLES ||--o{ USER_ROLES : "分配给"
    ROLES ||--o{ ROLE_PERMISSIONS : "绑定"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "被授予"

    USERS {
        bigint id PK
        varchar username UK "50, 索引"
        varchar email UK "100, 索引"
        varchar hashed_password "255"
        boolean is_active "默认 true"
        boolean is_superuser "默认 false"
        datetime last_login "可空"
        datetime created_at
        datetime updated_at
    }
    ROLES {
        bigint id PK
        varchar code UK "100"
        varchar name "100"
        varchar description "200, 可空"
        datetime created_at
        datetime updated_at
    }
    PERMISSIONS {
        bigint id PK
        varchar code UK "100"
        varchar name "100"
        varchar description "200, 可空"
        datetime created_at
        datetime updated_at
    }
    USER_ROLES {
        bigint user_id PK,FK "users.id CASCADE"
        bigint role_id PK,FK "roles.id CASCADE"
    }
    ROLE_PERMISSIONS {
        bigint role_id PK,FK "roles.id CASCADE"
        bigint permission_id PK,FK "permissions.id CASCADE"
    }
```

数据字典：

| 表 | 字段与约束 |
|----|-----------|
| `users` | `id` PK；`username` Varchar(50) 唯一+索引；`email` Varchar(100) 唯一+索引；`hashed_password` Varchar(255)；`is_active` Boolean 默认 true；`is_superuser` Boolean 默认 false；`last_login` DateTime 可空；时间戳 |
| `roles` | `id` PK；`code` Varchar(100) 唯一；`name` Varchar(100)；`description` Varchar(200) 可空；时间戳 |
| `permissions` | `id` PK；`code` Varchar(100) 唯一；`name` Varchar(100)；`description` Varchar(200) 可空；时间戳 |
| `user_roles` | 复合主键 `(user_id, role_id)`；两外键均 CASCADE |
| `role_permissions` | 复合主键 `(role_id, permission_id)`；两外键均 CASCADE |

### 2.2 RBAC 前端页面设计（摘要）

| 页面 | 布局要点 | 交互与状态 | 权限 |
|------|---------|-----------|------|
| 登录 `/login` | 全屏居中卡片：品牌区 + 用户名/密码/验证码输入 + 验证码图片刷新 + 登录按钮 | 验证码 5 分钟过期；按业务码展示错误（10001/10002/10003/10004/10005）；登录中禁用按钮；成功后拉取 `/users/me` 进工作台 | 公开 |
| 用户管理 `/system/users` | 搜索 + "新建用户"；表格列：用户名、邮箱、状态、角色、操作（分配角色/删除）；分页 | 新建弹窗、分配角色多选弹窗、删除二次确认 | 进入 `user:list`；按钮按 `user:create`/`user:delete`/`role:assign` |
| 角色管理 `/system/roles` | 搜索 + "新建角色"；表格列：编码、名称、描述、权限数、操作（编辑/分配权限/删除） | 新建/编辑弹窗、按模块分组的权限分配弹窗、删除二次确认 | 进入 `role:list`；按钮按 `role:create`/`role:update`/`role:delete`/`role:assign-permission` |
| 权限管理 `/system/permissions` | 统计卡片 + 搜索 + "新建权限"；表格列：ID、模块标签、权限编码、名称、描述、操作 | 创建/编辑弹窗（编辑时编码只读）、删除二次确认；通配权限码显示"通配"标签 | 进入 `permission:list`；按钮按 `permission:create`/`permission:update`/`permission:delete` |
| 无权限提示 / 403 Toast | 无权限页：锁形图标 + "无权限访问" + 返回工作台按钮；403：右上角 Toast"无权限执行该操作" | 无权限页不渲染业务内容、不自动重定向；403 不清 token 不跳转 | 已登录 |

完整布局与原型文件见 `ui-prototype-plan.md` 第 2.1、2.2、2.4 节；原型文件为 `docs/ui/v0_login.html`（计划新增）、`docs/ui/v9_system.html`（概览样式基线，管理页原型由 ui-prototype-plan Task 3 补齐）、`docs/ui/v10_auth_states.html`（计划新增）。

## 3. 认证需求与错误码

### 3.1 登录流程 `POST /api/v1/auth/login`

| 步骤 | 失败场景 | 业务码 |
|------|---------|--------|
| 1. 校验验证码 | 验证码不存在或已过期 | 10001 |
| 1. 校验验证码 | 验证码错误（`captcha/service.py` 中错误验证码原为 10002，改为 10005） | 10005 |
| 2. 查用户 | 用户不存在 | 10002 |
| 3. 账号状态 | `is_active=false` | 10004 |
| 4. 校验密码 | 密码错误 | 10003 |
| 5. 成功 | 更新 `last_login`，签发 JWT，返回 `access_token` 与 `token_type: bearer` | 200 |

### 3.2 登录态校验 `get_current_user`

- 从 `Authorization: Bearer <token>` 取 token；**缺少 Authorization 头**时也必须返回统一业务体 `{"code": 401, ...}`（`oauth2_scheme` 需关闭默认自动报错，统一抛 `BizException(401)`，不能返回 FastAPI 默认 HTTP 401 标准体）；签名错误、过期、解析失败 → `401`「未登录或 token 已过期」。
- `sub` 对应用户不存在 → `401`「用户不存在」。
- 用户 `is_active=false` → `401`「账号已被禁用」。
- 退出登录仅前端清除本地 token；V2 不做服务端 token 失效接口。

### 3.3 当前用户 `GET /api/v1/users/me`

- 仅需登录，无权限码要求。
- 响应在 `UserRead` 原有字段（`id`、`username`、`email`、`is_active`）基础上新增：
  - `is_superuser: bool`；
  - `roles: [{ id, code, name, description }]`；
  - `permissions: string[]`：有效权限码去重排序；`is_superuser=true` 时返回数据库中全部权限码。

## 4. 授权依赖设计（接口契约描述）

- 位置：新增 `src/core/permissions.py`（与 `get_current_user` 配合，在 `src/core/deps.py` 中复用）。
- 对外工厂：`require_permission(code: str)`，返回一个 FastAPI 依赖函数；路由以 `Depends(require_permission("<资源:动作>"))` 声明所需权限。
- 依赖内部职责：调用 `get_current_user` → 超级管理员放行 → 权限码匹配 → 不满足记录日志并抛 `BizException(code=403, message="无权限执行该操作")`。
- 匹配工具函数：接受"用户拥有权限码集合"与"所需权限码"，返回布尔值；独立可单测。
- 异常常量：在 `src/core/exceptions.py` 增加 403 常量与消息常量（如 `ERROR_CODE_403`、`ERROR_MSG_403`）。
- 权限依赖可同时用于 Router 级/接口级；本计划统一在接口函数参数上逐个声明，Swagger 可见。

## 5. 权限码目录（48 条细粒度）

> 种子 `PERM_DEFS` 只写入下表细粒度权限码，不再写入通配记录；老库已有通配记录保留不删。
>
> 数量口径：下表共 **48 条** = PRD 第 8 节列出的 47 条细粒度权限码 + PRD 8.2 注明的预留权限码 `user:update`（现有种子已有，新建库也写入、保留不删）。因此新建库权限总数为 48 条，AC12 与种子验收按此口径核对。

| 模块 | 权限码 | 名称 |
|------|--------|------|
| 用户 | `user:list` | 查看用户 |
| 用户 | `user:create` | 创建用户 |
| 用户 | `user:update` | 修改用户（预留，无接口） |
| 用户 | `user:delete` | 删除用户 |
| 角色 | `role:list` | 查看角色 |
| 角色 | `role:create` | 创建角色 |
| 角色 | `role:update` | 修改角色 |
| 角色 | `role:delete` | 删除角色 |
| 角色 | `role:assign` | 给用户分配角色 |
| 角色 | `role:assign-permission` | 给角色分配权限 |
| 权限 | `permission:list` | 查看权限 |
| 权限 | `permission:create` | 创建权限 |
| 权限 | `permission:update` | 修改权限 |
| 权限 | `permission:delete` | 删除权限 |
| 供应商 | `provider:list` | 查看供应商 |
| 供应商 | `provider:create` | 创建供应商 |
| 供应商 | `provider:update` | 修改供应商 |
| 供应商 | `provider:delete` | 删除供应商 |
| 供应商 | `provider:test` | 测试供应商连接 |
| 模型 | `model:list` | 查看模型 |
| 模型 | `model:create` | 创建模型 |
| 模型 | `model:update` | 修改模型 |
| 模型 | `model:delete` | 删除模型 |
| Prompt | `prompt:list` | 查看 Prompt |
| Prompt | `prompt:create` | 创建 Prompt |
| Prompt | `prompt:update` | 修改 Prompt |
| Prompt | `prompt:delete` | 删除 Prompt |
| Prompt | `prompt:publish` | 发布 Prompt |
| Prompt | `prompt:rollback` | 回滚 Prompt |
| 知识库 | `knowledge:list` | 查看知识库 |
| 知识库 | `knowledge:create` | 创建知识库 |
| 知识库 | `knowledge:update` | 修改知识库/配置/文档重试/分段编辑 |
| 知识库 | `knowledge:delete` | 删除知识库/文档/分段 |
| 知识库 | `knowledge:upload` | 上传文档 |
| 知识库 | `knowledge:test` | 检索测试 |
| 工具 | `tool:list` | 查看工具 |
| 工具 | `tool:create` | 创建工具 |
| 工具 | `tool:update` | 修改/启用/禁用工具 |
| 工具 | `tool:delete` | 删除工具 |
| 工具 | `tool:test` | 测试工具 |
| Agent | `agent:list` | 查看 Agent |
| Agent | `agent:create` | 创建 Agent |
| Agent | `agent:update` | 修改 Agent |
| Agent | `agent:delete` | 删除 Agent |
| Agent | `agent:start` | 启动 Agent |
| Agent | `agent:stop` | 停止 Agent |
| Agent | `agent:publish` | 发布 Agent |
| Agent | `agent:rollback` | 回滚 Agent |

## 6. 接口覆盖总表（白名单 / 仅登录 / 权限码）

### 6.1 白名单与仅登录

| 接口 | 要求 |
|------|------|
| `GET /health` | 公开 |
| `GET /api/v1/captcha`、`POST /api/v1/captcha` | 公开 |
| `POST /api/v1/auth/login` | 公开 |
| `GET /api/v1/users/me` | 仅需登录 |

### 6.2 系统管理接口

| 权限码 | 接口 |
|--------|------|
| `user:list` | `GET /api/v1/users`、`GET /api/v1/users/search`、`GET /api/v1/users/{user_id}`、`GET /api/v1/users/{user_id}/roles` |
| `user:create` | `POST /api/v1/users` |
| `user:delete` | `DELETE /api/v1/users/{user_id}` |
| `role:list` | `GET /api/v1/roles/`、`GET /api/v1/roles/search`、`GET /api/v1/roles/{role_id}` |
| `role:create` | `POST /api/v1/roles` |
| `role:update` | `PUT /api/v1/roles/{role_id}` |
| `role:delete` | `DELETE /api/v1/roles/{role_id}` |
| `role:assign` | `PUT /api/v1/users/{user_id}/roles` |
| `role:assign-permission` | `PUT /api/v1/roles/{role_id}/permissions` |
| `permission:list` | `GET /api/v1/permissions/`、`GET /api/v1/permissions/search`、`GET /api/v1/permissions/{permission_id}` |
| `permission:create` | `POST /api/v1/permissions` |
| `permission:update` | `PUT /api/v1/permissions/{permission_id}` |
| `permission:delete` | `DELETE /api/v1/permissions/{permission_id}` |

### 6.3 业务模块接口（详见各模块计划书）

| 模块 | 权限码与接口映射摘要 |
|------|---------------------|
| 供应商 | `provider:list` 查列表/详情；`provider:create/update/delete` 写操作；`provider:test` 测试连接 |
| 模型 | `model:list` 查列表/详情；`model:create/update/delete` 写操作 |
| Prompt | `prompt:list` 查列表/详情/版本；`prompt:create/update/delete` 写操作；`prompt:publish` 发布；`prompt:rollback` 回滚 |
| 知识库 | `knowledge:list` 查知识库/文档/分段；`knowledge:create` 建库；`knowledge:update` 改库/配置/文档重试/分段编辑；`knowledge:delete` 删库/文档/分段；`knowledge:upload` 上传文档；`knowledge:test` 检索测试 |
| 工具 | `tool:list` 查列表/详情；`tool:create/delete` 创建/删除；`tool:update` 修改/启用/禁用；`tool:test` 测试 |
| Agent | `agent:list` 查列表/详情/版本；`agent:create/update/delete` 写操作；`agent:start/stop/publish/rollback` 生命周期操作 |

## 7. 权限管理接口（沿用）

- 角色 CRUD：`/api/v1/roles` 系列；
- 给角色分配权限：`PUT /api/v1/roles/{role_id}/permissions`，请求体 `{ "permission_ids": [...] }`；
- 给用户分配角色：`PUT /api/v1/users/{user_id}/roles`，请求体 `{ "role_ids": [...] }`；
- 权限 CRUD：`/api/v1/permissions` 系列；
- 上述接口全部纳入权限保护；分配变更后下一次请求立即生效，无需重新登录。

## 8. 种子数据幂等设计（`init_data.py`）

| 规则 | 说明 |
|------|------|
| 权限码同步 | 每次执行按 `code` 判重，只插入缺失的细粒度权限码；不删除、不修改已有权限码；不再插入 `agent:*` 等通配记录 |
| 角色新建时 | `admin` 绑定全部权限码；`operator` 绑定只读权限：`user:list`、`role:list`、`permission:list`、`provider:list`、`model:list`、`prompt:list`、`knowledge:list`、`tool:list`、`agent:list` |
| 老库升级（角色已存在） | 把**本次新插入的**权限码绑定到 `admin` 角色；已存在但被管理员移除的权限不重新授予 |
| `operator` 角色 | 已存在时其绑定不做任何改动 |
| 已有用户时 | 权限同步与 admin 角色补绑始终执行；其余演示数据保持"已存在则跳过" |
| 初始管理员 | `admin` 保持 `is_superuser=true` |

## 9. 前端权限控制设计

### 9.1 登录态与权限数据

- 登录成功后存储 token，并调用 `GET /api/v1/users/me` 获取 `is_superuser`、`roles`、`permissions`，写入全局登录态（React Context）。
- 页面刷新后重新调用 `/users/me` 拉取；请求失败按业务码处理（401 → 清除 token 跳 `/login`）。
- 权限工具 `hasPermission(code)`：`is_superuser` 为真 → true；权限集合包含精确 `code` → true；存在 `资源:*` 且 `code` 以 `资源:` 开头 → true；否则 false。
- `hasAnyPermission(codes)`：任一满足即真。

### 9.2 菜单权限映射（侧边栏）

| 菜单 / 路由 | 显示条件（满足其一） |
|-------------|---------------------|
| 工作台 `/` | 仅需登录 |
| Agent 管理 `/agents` | `agent:list` |
| 模型管理 `/models` | `model:list` 或 `provider:list` |
| Prompt 管理 `/prompts` | `prompt:list` |
| 知识库管理 `/knowledge` | `knowledge:list` |
| 工具管理 `/tools` | `tool:list` |
| 对话日志 `/conversations` | 仅需登录 |
| 数据统计 `/analytics` | 仅需登录 |
| 系统管理 → 用户管理 `/system/users` | `user:list` |
| 系统管理 → 角色管理 `/system/roles` | `role:list` |
| 系统管理 → 权限管理 `/system/permissions` | `permission:list` |
| 系统管理其他子页（API Key/审计/告警/设置） | 仅需登录 |

补充规则：

- "系统管理"父级菜单仅当至少一个子菜单可见时显示。
- "模型管理"：两者都有时点击进 `/models`，页面内"供应商管理"入口需 `provider:list`；仅有 `provider:list` 时点击直接进入 `/models/providers`。

### 9.3 路由权限映射（对照 `app/src/App.tsx`）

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
| `/tools/:id/edit` | `tool:update`（**待需求方审批的路由变更**，见 `tool-plan.md`；未获确认前不配置） |
| `/system/users` | `user:list` |
| `/system/roles` | `role:list` |
| `/system/permissions` | `permission:list` |
| `/`、`/profile`、`/settings`、`/conversations/**`、`/analytics/**`、`/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` | 仅需登录 |

- 路由守卫只校验该路由自身的权限码（例如访问 `/agents/create` 校验 `agent:create`，不额外要求 `agent:list`）。
- 无权限直接访问时展示"无权限访问"提示页（含"返回工作台"按钮），不渲染业务内容，不自动重定向。

### 9.4 按钮级权限

| 模块/操作 | 所需权限码 |
|-----------|-----------|
| 新建用户 / 删除用户 / 分配角色 | `user:create` / `user:delete` / `role:assign` |
| 新建/编辑/删除角色 | `role:create` / `role:update` / `role:delete` |
| 给角色分配权限 | `role:assign-permission` |
| 新建/编辑/删除权限 | `permission:create` / `permission:update` / `permission:delete` |
| 供应商：新建/编辑/删除/测试连接 | `provider:create` / `provider:update` / `provider:delete` / `provider:test` |
| 模型：新建/编辑/删除 | `model:create` / `model:update` / `model:delete` |
| Prompt：新建/编辑/删除/发布/回滚 | `prompt:create` / `prompt:update` / `prompt:delete` / `prompt:publish` / `prompt:rollback` |
| 知识库：新建 | `knowledge:create` |
| 知识库：编辑、改配置、重试、分段编辑 | `knowledge:update` |
| 知识库：删除知识库/文档/分段 | `knowledge:delete` |
| 知识库：上传文档 | `knowledge:upload` |
| 知识库：检索测试 | `knowledge:test` |
| 工具：新建/编辑/删除/测试/启用/禁用 | `tool:create` / `tool:update` / `tool:delete` / `tool:test`（启用禁用同 `tool:update`） |
| Agent：新建/编辑/删除/启动/停止/发布/回滚 | `agent:create` / `agent:update` / `agent:delete` / `agent:start` / `agent:stop` / `agent:publish` / `agent:rollback` |
| 工作台快捷入口：新建 Agent / 新建知识库（**待需求方确认的建议项，不属于 PRD V2 既定范围**；确认后由 `platform-pages-plan.md` Task 2 主责） | `agent:create` / `knowledge:create`（无权限隐藏） |

### 9.5 错误处理与 Mock 模式

- `client.ts`：必须同时处理 **HTTP 状态 401** 与 **HTTP 200 响应体 `code=401`** → 清除 token、跳转 `/login`；**HTTP 200 响应体 `code=403`** → 不跳转、不清理 token，展示错误提示"无权限执行该操作"。现有 `client.ts` 仅判断 `res.status === 401`，需在解析响应体后补充业务码判断。
- 登录页、验证码请求不携带 token 也能正常工作。
- Mock 模式（`VITE_USE_MOCK !== 'false'`）：登录态与 `hasPermission` 视为超级管理员/全部权限放行，保证原型可用；真实模式严格执行权限判断。

## 10. 实施任务

### Task 1: 错误码与权限码目录

**Files:**
- Modify: `src/core/exceptions.py`
- Modify: `src/modules/captcha/service.py`（验证码错误码 10002 → 10005）
- Modify: `init_data.py`

**Interfaces:**
- Consumes: PRD 第 8 节权限码总表
- Produces: 403 业务码常量；10005 验证码错误码；48 条 `PERM_DEFS` 细粒度权限码

- [ ] **Step 1:** 在 `src/core/exceptions.py` 增加 403 错误码与消息常量。
- [ ] **Step 2:** 将 `captcha/service.py` 中"验证码错误"业务码由 10002 改为 10005，确认用户不存在仍返回 10002。
- [ ] **Step 3:** 更新 `init_data.py` 的 `PERM_DEFS` 为第 5 节全部 48 条细粒度权限码（保留 `user:update` 预留项），移除通配定义。
- [ ] **Step 4:** 运行 `pytest` 确认现有测试不回归。

### Task 2: 授权依赖

**Files:**
- Create: `src/core/permissions.py`
- Modify: `src/core/deps.py`
- Modify: `src/utils/jwt_utils.py`（`OAuth2PasswordBearer` 改为 `auto_error=False`，缺少 Authorization 头时统一由 `get_current_user` 抛 `BizException(401)`）

**Interfaces:**
- Consumes: `get_current_user`、`BizException`、`Role.permissions`（selectin）
- Produces: `require_permission(code: str)` 依赖工厂；纯函数权限匹配工具（输入用户权限码集合与所需权限码，返回是否放行）

- [ ] **Step 1:** 实现纯函数匹配逻辑：精确匹配、`<资源>:*` 通配、不匹配返回 false；权限码按两段式 `资源:动作`，`agent:*` 匹配 `agent:create` 等，不匹配 `agentx:list`。
- [ ] **Step 2:** 调整 `oauth2_scheme` 关闭自动报错（`auto_error=False`），在 `get_current_user` 中 token 缺失时抛 `BizException(401, "未登录或 token 已过期")`，保证缺少 Authorization 头也返回统一业务体 `{"code":401,...}` 而非 FastAPI 默认 HTTP 401 体。
- [ ] **Step 3:** 实现 `require_permission(code)`：先调用 `get_current_user`；`is_superuser` 放行；聚合角色权限；匹配失败记录警告日志（用户 ID、请求方法、路径、所需权限码）并抛 403。
- [ ] **Step 4:** 确认权限判断不缓存，每次请求实时读取角色/权限。
- [ ] **Step 5:** 补充单元测试：精确匹配、通配匹配（`agent:*` 覆盖 `agent:publish`、不覆盖 `agentx:list`）、缺少 Authorization 头返回业务码 401、权限回收后下一次请求 403、已登录无权限返回 403 而非 401。

### Task 3: `/users/me` 权限返回

**Files:**
- Modify: `src/modules/user/schema.py`
- Modify: `src/modules/user/service.py`、`src/modules/user/api.py`

**Interfaces:**
- Consumes: `get_current_user`、`Permission` 查询
- Produces: `/api/v1/users/me` 响应新增 `is_superuser`、`roles`、`permissions`

- [ ] **Step 1:** 扩展当前用户响应 schema，新增 `is_superuser`、`roles`（id、code、name、description）、`permissions: list[str]`；保持原有字段与含义不变。
- [ ] **Step 2:** 普通用户：汇总其角色关联权限码去重；超级管理员：返回数据库中全部权限码。
- [ ] **Step 3:** 确认 `/users/me` 仅要求登录，不挂权限依赖。
- [ ] **Step 4:** 补充测试验证两种用户返回结构一致。

### Task 4: 系统管理接口权限保护

**Files:**
- Modify: `src/modules/user/api.py`、`src/modules/role/api.py`、`src/modules/permission/api.py`

**Interfaces:**
- Consumes: `require_permission`
- Produces: 第 6.2 节映射的全部接口权限依赖声明

- [ ] **Step 1:** 用户接口按表挂 `user:list` / `user:create` / `user:delete` / `role:assign`；`/users/me` 保持仅登录。
- [ ] **Step 2:** 角色接口按表挂 `role:list` / `role:create` / `role:update` / `role:delete` / `role:assign-permission`。
- [ ] **Step 3:** 权限接口按表挂 `permission:list` / `permission:create` / `permission:update` / `permission:delete`。
- [ ] **Step 4:** 逐接口核对无遗漏，确认已登录无权限返回 403。

### Task 5: 业务模块接口权限保护

**Files:**
- Read: `src/modules/provider/api.py`、`src/modules/model/api.py`、`src/modules/prompt/api.py`、`src/modules/knowledge/api.py`、`src/modules/tool/api.py`、`src/modules/agent/api.py`（只读复核，权限依赖由各业务模块 Task 1 主责添加）

**Interfaces:**
- Consumes: `require_permission`
- Produces: 第 6.3 节接口权限映射的跨模块核对结论

> 主责划分：各业务模块 `api.py` 的权限依赖由该模块计划 Task 1 实现；本任务做跨模块只读核对与遍历验证，差异反馈给对应模块 Task 1。

- [ ] **Step 1:** 按第 6.3 节与各模块计划书映射逐模块只读核对权限依赖是否齐全；记录差异反馈给对应模块 Task 1。
- [ ] **Step 2:** 核对白名单（登录、验证码、`/health`）未误挂依赖。
- [ ] **Step 3:** 以低权限用户遍历每个受保护接口，确认无权限均返回 403。

### Task 6: 种子数据幂等改造

**Files:**
- Modify: `init_data.py`

**Interfaces:**
- Consumes: 第 5 节权限码目录
- Produces: 幂等的权限同步与角色默认绑定逻辑

- [ ] **Step 1:** 将权限码同步与演示数据初始化拆分为独立逻辑，权限同步在"已存在用户"时仍执行。
- [ ] **Step 2:** 新角色创建时写默认授权（admin 全部权限，operator 9 条只读权限）；已存在角色不重写绑定。
- [ ] **Step 3:** 记录本次新插入的权限码，并将其绑定到已存在的 `admin` 角色。
- [ ] **Step 4:** 连续执行两次种子脚本，验证权限数量、角色绑定数量不变且无报错；验证管理员手工移除权限后重跑不恢复。

### Task 7: 前端登录态与权限上下文

**Files:**
- Create: `app/src/contexts/AuthContext.tsx`
- Create: `app/src/utils/permission.ts`
- Create: `app/src/components/Toast.tsx`（轻量全局 Toast：导出推送函数 + 挂载于根组件的展示组件，不引入新依赖）
- Modify: `app/src/services/auth.ts`、`app/src/services/api/client.ts`、`app/src/services/api/system.ts`（`getCurrentUser` 返回类型扩展 `is_superuser`、`roles`、`permissions`）、`app/src/services/mock/system.ts`（补齐 `is_superuser`/`roles`/`permissions` mock 数据）、`app/src/main.tsx`、`app/src/pages/Login.tsx`

**Interfaces:**
- Consumes: `GET /api/v1/users/me` 的 `is_superuser`、`roles`、`permissions`
- Produces: `useAuth()`（当前用户、权限集合、`hasPermission`、`hasAnyPermission`、刷新拉取、登出）；`client.ts` 403 提示（通过全局 Toast 事件展示）

- [ ] **Step 1:** 登录成功后与页面刷新时拉取 `/users/me` 并写入 Context：`Login.tsx` 登录成功后调用 `refreshUser()`（或由 AuthContext 监听 token 变化触发拉取），页面刷新时在受保护布局挂载时重新拉取；复用 `services/api/system.ts` 的 `getCurrentUser`（扩展其类型）或由 AuthContext 直接调用 `apiClient.get('/users/me')`；拉取失败且业务码为 401 时清 token 跳登录。
- [ ] **Step 2:** 实现 `hasPermission` / `hasAnyPermission`：超级管理员放行、精确匹配、通配匹配（与后端规则一致）。
- [ ] **Step 3:** 调整 `client.ts`：解析响应体后判断业务码——`json.code === 401` 时清除 token 并跳转 `/login`；`json.code === 403` 时通过全局 Toast 事件展示"无权限执行该操作"（`client.ts` 不直接渲染 UI，由 `Toast.tsx` 根组件订阅展示），不跳转、不清 token；同时保留对 HTTP 状态 `res.status === 401` 的兼容处理。验证方式：用过期 token 调受保护接口，确认收到 HTTP 200 + `code=401` 时页面跳转 `/login`；用无权限账号调用，确认仅出现 403 提示且停留在当前页。
- [ ] **Step 4:** Mock 模式按超级管理员/全权限放行：Mock 模式下不请求 `/users/me`，由 AuthContext 直接合成超级管理员身份（`is_superuser=true`、全量权限码）；若需与真实模式同构，则在 `services/mock/system.ts` 补齐返回 `BackendUser` 形态的 `getCurrentUser`。

### Task 8: 前端菜单与路由权限守卫

**Files:**
- Modify: `app/src/layouts/DashboardLayout.tsx`
- Modify: `app/src/App.tsx`
- Create: `app/src/components/PermissionRoute.tsx`

**Interfaces:**
- Consumes: `useAuth`、`hasPermission`、`hasAnyPermission`
- Produces: 按第 9.2 节裁剪的侧边栏菜单；按第 9.3 节校验的路由守卫；无权限提示页

> 主责划分：`App.tsx` 的路由守卫框架与 `DashboardLayout.tsx` 的菜单权限框架由本任务统一维护；`tool-plan.md` 新增 `/tools/:id/edit` 等模块路由只做路由声明并调用 `PermissionRoute`，不另建守卫逻辑。

- [ ] **Step 1:** 侧边栏菜单项按权限条件显示；"系统管理"父级仅当有可见子项时显示。主责划分：`DashboardLayout.tsx` 的菜单权限框架由本任务统一实现，各业务模块计划仅提供条件说明，不并行修改该文件。
- [ ] **Step 2:** 实现"模型管理"入口分支：仅 `provider:list` 时直达 `/models/providers`；两者都有时进 `/models`，页面内供应商入口按 `provider:list` 显示。
- [ ] **Step 3:** 新增 `PermissionRoute` 包裹需权限的路由，只校验该路由自身权限码；无权限时展示"无权限访问"提示且不渲染子内容。
- [ ] **Step 4:** 核对第 9.3 节路由表全部路由均已配置（待审批路由获批后再补配）。

### Task 9: 前端按钮级权限控制

**Files:**
- Modify: `app/src/pages/system/Users.tsx`、`Roles.tsx`、`Permissions.tsx`
- Read: `app/src/pages/agent/*`、`model/*`、`prompt/*`、`knowledge/*`、`tool/*` 对应页面（只读复核，按钮实现由各业务模块 Task 3 主责）

**Interfaces:**
- Consumes: `hasPermission`
- Produces: 按第 9.4 节隐藏/不渲染无权限操作按钮

- [ ] **Step 1:** 系统管理三页按权限表控制新建/编辑/删除/分配角色/分配权限按钮。
- [ ] **Step 2:** 只读复核业务模块页面按钮权限已由各模块 Task 3 实现，记录差异但不直接修改；如有差异反馈给对应模块 Task 3。
- [ ] **Step 3:** 逐页以只读账号验证无操作按钮且无越权请求。

### Task 10: 测试与验收

**Files:**
- Create: `test/test_authz.py`（或按模块拆分）
- Modify: `test/` 现有认证相关测试（如有）

**Interfaces:**
- Consumes: 全部后端改动
- Produces: 覆盖 AC1–AC9、AC12 的自动化测试；AC10、AC11 的人工验收清单

> 测试隔离：`get_db` 使用全局引擎且本地库固定为 `./chenguang.db`，测试须使用临时 SQLite 测试库（独立引擎/临时文件）并通过 FastAPI `app.dependency_overrides[get_db]` 注入测试会话，禁止直接写开发库；每个用例前建表/清数据。种子幂等测试（Step 5）不经过 FastAPI 依赖，需让 `init_data.py` 的种子函数接受 session/引擎参数（或测试中对 `init_data.engine`/`AsyncSessionLocal` 替换/打补丁）指向临时 SQLite 库。

- [ ] **Step 1:** 编写认证测试：未登录 401、验证码 10001/10005、用户不存在 10002、密码错误 10003、禁用 10004、token 过期/无效 401。
- [ ] **Step 2:** 编写授权测试：超级管理员全放行、精确权限、通配权限、已登录无权限 403、权限回收即时生效、移除角色即时生效。
- [ ] **Step 3:** 编写白名单测试与 `/users/me` 字段测试。
- [ ] **Step 4:** 前端人工验收（AC10/AC11）：用仅查看权限账号登录，确认侧边栏仅显示有权限菜单与仅需登录菜单、创建/编辑/删除按钮不显示、直接访问无权限路由显示无权限提示页；用仅有 `provider:list` 账号确认"模型管理"直达 `/models/providers`；用过期 token 确认 401 跳转 `/login`；用无权限账号触发接口确认 403 仅提示无权限、不跳登录。
- [ ] **Step 5:** 编写种子幂等测试：重复执行不重复、老库补绑、不恢复已移除权限。
- [ ] **Step 6:** 运行 `pytest` 全部通过；前端执行 `npm.cmd run build` 与 `npm.cmd run lint` 通过。

## 11. 验收标准（对应 PRD 第 12 节）

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| AC1 | 未登录访问受保护接口（如 `GET /api/v1/users`） | 返回业务码 `401` |
| AC2 | 错误验证码/密码/用户/禁用账号登录 | 分别返回 10005 / 10003 / 10002 / 10004；验证码过期或不存在 10001 |
| AC3 | `admin`（`is_superuser=true`）登录后调用任意受保护接口 | 全部放行 |
| AC4 | 普通用户仅拥有 `user:list` | `GET /api/v1/users` 成功；`POST /api/v1/users` 返回 `403` |
| AC5 | 角色拥有 `agent:*` | 所有 `/api/v1/agents/**` 放行；`/api/v1/tools` 等返回 `403` |
| AC6 | 运行时移除权限或用户角色 | 下一次请求立即按最新权限判断，无需重新登录 |
| AC7 | 已登录但无权限 | 返回业务码 `403`，不返回 `401` |
| AC8 | 白名单接口（登录、验证码、`/health`） | 不携带 token 正常访问 |
| AC9 | `GET /api/v1/users/me` | 返回含 `is_superuser`、`roles`、`permissions` 的当前用户信息 |
| AC10 | 前端仅有查看权限的账号 | 侧边栏显示有权限菜单与仅需登录菜单（工作台/对话日志/数据统计/系统管理其余子页）；创建/编辑/删除按钮不显示；直接访问无权限路由显示无权限提示；仅有 `provider:list` 时"模型管理"直达 `/models/providers` |
| AC11 | 前端 token 过期/失效 | 401 跳登录；403 仅提示无权限 |
| AC12 | 重复执行 `init_data.py` | 不重复插入权限，补齐缺失权限码与绑定 |

## 12. 非目标（Out of Scope）

- 智能助手（规划至 V3）；
- 数据级权限、多租户、字段级权限；
- SSO/OAuth2、手机号/邮箱登录、注册、找回密码；
- token 刷新与服务端黑名单；退出登录仅前端清除 token；
- 对话日志、数据统计等无后端模块页面的权限码（V2 仅需登录）；
- 全局默认登录校验中间件与集中式路径映射表（PRD 方案 2/3）。

## 13. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| 遗漏某个接口的权限依赖 | 越权访问 | 逐模块 API 文件核对 + 低权限用户遍历接口测试 |
| 老库存在通配权限 | 新种子不写通配后角色权限语义变化 | `admin` 自动补绑新细粒度权限；匹配逻辑继续支持通配；不删老记录 |
| 前端刷新时 `/users/me` 尚未返回就渲染页面 | 菜单/按钮闪烁或误判 | 权限加载中显示加载态，加载完成后渲染受保护内容 |
| 403 被前端误当作登录失效 | 用户被迫重新登录 | `client.ts` 严格区分 401 与 403，测试覆盖 |
| 种子脚本重复执行覆盖用户自定义数据 | 管理员配置丢失 | 仅在角色新建时写默认绑定；老库只补绑本次新插入权限 |
