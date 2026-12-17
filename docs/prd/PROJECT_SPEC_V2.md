# 辰光Agent平台 — 产品需求文档 V2（PRD）

> 本文档是 `docs/PROJECT_SPEC.md` 的 V2 版本，在原有平台说明的基础上新增 **RBAC（认证 + 授权）** 需求。
> 本文档用于需求对齐与评审，评审通过后作为后续开发与验收依据。

## 1. 文档信息

| 项目 | 内容 |
|------|------|
| 文档名称 | 辰光Agent平台 产品需求文档 V2 |
| 版本 | V2.0 |
| 基线文档 | `docs/PROJECT_SPEC.md` |
| 本期新增 | RBAC：认证（登录）、授权（接口级权限校验） |
| 本期不包含 | 智能助手（规划至 V3） |

### 变更记录

| 版本 | 内容 |
|------|------|
| V1 | 平台整体说明（架构、模块、开发规范、待实现清单） |
| V2 | 新增 RBAC 模块需求：认证、授权、权限码目录、前端权限控制、验收标准；明确智能助手延后至 V3 |

---

## 2. 背景与目标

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

**V2 目标**：补齐 RBAC 的完整闭环——
1. **认证**：用户登录后获得身份凭证，可识别“当前是谁”；
2. **授权**：明确“该用户是否有权限操作这个资源”，在后端每个接口上落校验，前端按权限控制界面元素。

---

## 3. 范围

### 3.1 本期范围（V2 In Scope）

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

### 3.2 非目标（V2 Out of Scope）

- **智能助手**：V2 不做需求与实现，规划到 V3（见第 14 节）。
- 数据级权限（如“只能操作本人/本部门数据”）、多租户、字段级权限；
- 单点登录（SSO/OAuth2）、手机号/邮箱登录、注册、找回密码；
- token 刷新与主动失效（服务端黑名单）；退出登录仅前端清除 token；
- 对话日志、数据统计等尚无后端模块的前端页面的权限控制（仅要求登录，V2 不分配权限码）。

### 3.3 V3 规划（占位）

- **智能助手**模块：V3 再行需求对齐与设计，本 PRD 不做展开。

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

## 5. 方案选择

授权实现比较过三种方案：

| 方案 | 说明 | 取舍 |
|------|------|------|
| **方案 1：接口级依赖（已选定）** | 在需要保护的路由上声明 `Depends(require_permission("资源:动作"))`；依赖内部完成登录校验、超级管理员放行、权限码匹配与 403 抛出 | FastAPI 标准写法；路由所需权限一目了然，Swagger 可见，易测试；需要对现有接口逐个补充依赖 |
| 方案 2：全局登录 + 白名单 + 接口依赖 | 在方案 1 基础上加全局默认登录校验中间件/依赖 | 默认受保护、不易漏；多一层基础设施与白名单维护 |
| 方案 3：集中式路径映射表 | 中间件里维护 `方法 + 路径 → 权限码` 映射表统一校验 | 规则集中；但路径匹配脆弱、不易排查、无法体现在路由定义中 |

**结论**：采用 **方案 1（接口级依赖）**。全局默认登录校验（方案 2）与集中映射（方案 3）本期不做。

---

## 6. RBAC 模型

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

## 7. 功能需求

### 7.1 认证（登录）

#### 7.1.1 获取验证码

- 接口：`GET /api/v1/captcha`
- 返回 base64 图片与唯一 `key`；验证码存入缓存（5 分钟过期）。
- 无需登录。
- 接口：`POST /api/v1/captcha` 用于校验验证码（现有实现保留）。
- 无需登录。

#### 7.1.2 登录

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

#### 7.1.3 登录态校验（所有受保护接口）

- 所有非白名单接口通过 `Authorization: Bearer <token>` 传递 token。
- `get_current_user` 负责：
  - 校验 token 签名与有效期；失败返回业务码 `401`（未登录或 token 已过期）；
  - 按 `sub` 查询用户；用户不存在返回 `401`（用户不存在）；
  - 用户被禁用返回 `401`（账号已被禁用）。
- 退出登录：前端清除本地 token，跳转登录页；V2 不提供服务端 token 失效接口。

#### 7.1.4 当前用户信息与权限

- 接口：`GET /api/v1/users/me`
- 仅要求已登录（无权限码要求）。
- 响应在现有 `UserRead` 字段（`id`、`username`、`email`、`is_active`）基础上**新增**：
  - `is_superuser: bool`
  - `roles: [{ id, code, name, ... }]`
  - `permissions: string[]` —— 当前用户有效权限码集合（由其角色关联的权限码去重得到）；若 `is_superuser=true`，返回数据库中全部权限码（与普通用户保持同一结构，前端统一按权限码判断，同时也可用 `is_superuser` 判断）
- 字段新增属于向后兼容变更，不修改原有字段含义。

### 7.2 授权（接口级权限校验）

#### 7.2.1 校验依赖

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

#### 7.2.2 接口覆盖要求

- 除白名单与“仅需登录”接口外，**所有现有接口**（用户、角色、权限、供应商、模型、Prompt、知识库、工具、Agent 共 76 个接口中的受保护部分）都必须声明对应权限码。
- 白名单（无需登录、无权限码）：
  - `POST /api/v1/auth/login`
  - `GET /api/v1/captcha`、`POST /api/v1/captcha`
  - `GET /health`
- 仅需登录（无权限码）：
  - `GET /api/v1/users/me`
- 已登录且需要权限码的接口见第 8 节权限码总表。
- 已登录用户被拒绝时必须是 `403` 业务码，不能返回 `401`（避免前端误判为重新登录）。

#### 7.2.3 权限管理接口的授权

- 用户、角色、权限的管理接口本身同样受权限保护：
  - 用户管理：`user:list` / `user:create` / `user:delete`
  - 角色管理：`role:list` / `role:create` / `role:update` / `role:delete` / `role:assign`（给用户分配角色）/ `role:assign-permission`（给角色分配权限）
  - 权限管理：`permission:list` / `permission:create` / `permission:update` / `permission:delete`

### 7.3 权限管理（沿用现有接口）

- 角色 CRUD：`/api/v1/roles` 系列；
- 给角色分配权限：`PUT /api/v1/roles/{role_id}/permissions`，请求体 `{"permission_ids": [...]}`；
- 给用户分配角色：`PUT /api/v1/users/{user_id}/roles`，请求体 `{"role_ids": [...]}`；
- 权限 CRUD：`/api/v1/permissions` 系列；
- 分配变更后下一次请求立即生效，无需用户重新登录。

### 7.4 前端权限控制

1. **登录后获取权限**：登录成功存储 token 后，调用 `GET /api/v1/users/me` 获取 `is_superuser`、`roles`、`permissions`，保存在全局登录态中（刷新页面后重新拉取）。
2. **菜单控制**：侧边栏菜单项根据所需权限码显示/隐藏（映射见第 15 节附录）；`is_superuser=true` 时全部显示。
3. **路由控制**：直接访问无权限的页面路由时，展示“无权限访问”提示（或重定向到工作台），不渲染业务内容。
4. **按钮控制**：创建/编辑/删除/发布/回滚/启用/禁用/分配权限/分配角色等操作按钮，根据权限码显示或隐藏。
5. **错误处理**：
   - 业务码 `401`：清除 token，跳转 `/login`（沿用现有逻辑）；
   - 业务码 `403`：不跳转登录，展示“无权限执行该操作”的错误提示。
6. 登录页、验证码请求不携带 token 也正常工作。

### 7.5 种子数据（`init_data.py`）

- `PERM_DEFS` 扩展为第 8 节完整权限码目录（新增 `role:create`、`role:update`、`role:delete`、`role:assign-permission`、`provider:*`、`model:create/update/delete` 等缺失项）。
- 角色默认授权：
  - `admin`（管理员）：绑定全部权限码；
  - `operator`（运营人员）：默认只读，绑定以下查看权限：
    `user:list`、`role:list`、`permission:list`、`provider:list`、`model:list`、`prompt:list`、`knowledge:list`、`tool:list`、`agent:list`；
  - 初始用户 `admin` 保持 `is_superuser=true`。
- 种子逻辑必须**幂等**：对已存在的数据库再次执行时，补齐缺失的权限码、补齐角色-权限绑定，不重复插入、不覆盖用户自定义数据。
- 注意：当前 `init_data.py` 在“已存在用户”时会整体跳过（`if await _count(db, User): return`），需要调整为：权限码与 `admin` 角色默认绑定的同步始终执行（可独立成一段幂等逻辑），其余演示数据保持原有“已存在则跳过”的行为。
- **实现决定（避免与管理员手动回收权限冲突）**：
  - 每次执行：只插入缺失的权限码（按 `code` 判重），不删除、不改已有权限码；
  - 角色默认绑定只在角色**本次新建**时写入（`admin` 绑定全部权限码，`operator` 绑定只读权限）；
  - 对已存在的数据库：把**本次新插入的**权限码绑定到 `admin` 角色，用于老库升级；已经存在但被管理员从角色上移除的权限不自动重新授予；`operator` 的已有绑定不做任何改动。

---

## 8. 权限码总表

权限码格式：`资源:动作`。通配权限 `资源:*` 匹配该资源下所有权限码。

### 8.1 白名单 / 仅登录接口

| 接口 | 要求 |
|------|------|
| `GET /health` | 公开 |
| `GET /api/v1/captcha` | 公开 |
| `POST /api/v1/captcha` | 公开 |
| `POST /api/v1/auth/login` | 公开 |
| `GET /api/v1/users/me` | 仅需登录 |

### 8.2 系统管理（用户 / 角色 / 权限）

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

### 8.3 业务模块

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

## 9. 数据模型

沿用现有模型，无表结构变更：

| 表 | 关键字段 |
|----|---------|
| `users` | `id`、`username`、`email`、`hashed_password`、`is_active`、`is_superuser`、`last_login`、`roles`(M:N) |
| `roles` | `id`、`code`、`name`、`description`、`permissions`(M:N) |
| `permissions` | `id`、`code`、`name`、`description` |
| `user_roles` | `user_id`、`role_id`（复合主键） |
| `role_permissions` | `role_id`、`permission_id`（复合主键） |

需要变更的仅为 `init_data.py` 中的权限/角色种子数据（见 7.5）。

---

## 10. 接口与错误码约定

统一响应格式：

```json
{ "code": 200, "message": "success", "data": {} }
```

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

---

## 11. 非功能需求

- **向后兼容**：现有接口路径、请求体与响应字段保持不变；仅 `/api/v1/users/me` 增加字段。
- **安全性**：JWT 不携带权限信息；403 与 401 严格区分；密码仍使用 bcrypt 哈希；验证码仍由缓存校验。
- **实时性**：授权判断每次请求实时查询数据库（不缓存），角色/权限调整立即生效。
- **性能**：每次受保护请求按需加载用户角色与权限（SQLAlchemy `selectin` 预加载），在现有规模下可接受。
- **日志**：无权限访问记录日志（至少包含用户 ID、请求方法与路径、所需权限码），便于排查。
- **环境**：后端 Python 3.13 + FastAPI，本地 SQLite / 生产 MySQL 均需可用；无需新增依赖。

---

## 12. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| AC1 | 未登录访问受保护接口（如 `GET /api/v1/users`） | 返回业务码 `401` |
| AC2 | 使用错误的验证码/密码登录 | 分别返回对应业务码（验证码错误 / 10002 / 10003 / 10004） |
| AC3 | 使用 `admin`（`is_superuser=true`）登录后调用任意受保护接口 | 全部放行 |
| AC4 | 普通用户仅拥有 `user:list` | `GET /api/v1/users` 成功；`POST /api/v1/users` 返回 `403` |
| AC5 | 角色拥有 `agent:*` | 所有 `/api/v1/agents/**` 接口放行；`/api/v1/tools` 等未授权资源返回 `403` |
| AC6 | 运行时从角色移除某权限或移除用户角色 | 下一次请求立即按最新权限判断（无需重新登录） |
| AC7 | 已登录但无权限 | 返回业务码 `403`，不返回 `401` |
| AC8 | 白名单接口（登录、验证码、`/health`） | 不携带 token 也能正常访问 |
| AC9 | `GET /api/v1/users/me` | 返回含 `is_superuser`、`roles`、`permissions` 的当前用户信息 |
| AC10 | 前端：用仅有查看权限的账号登录 | 侧边栏仅显示有权限的菜单；创建/编辑/删除按钮不显示；直接访问无权限路由显示无权限提示；仅有 `provider:list` 时“模型管理”菜单可直达 `/models/providers` |
| AC11 | 前端：token 过期/失效 | 收到 401 后跳转登录页；收到 403 时仅提示无权限 |
| AC12 | 种子数据重复执行 `init_data.py` | 幂等：不重复插入权限，补齐缺失权限码与绑定 |

---

## 13. 实施范围（涉及文件，供计划参考）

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

## 14. V3 规划

- **智能助手**：V2 不涉及；V3 再进行需求对齐、方案设计与实现。

---

## 15. 附录：前端菜单与权限映射

| 菜单 / 路由 | 所需权限（满足其一即显示） |
|-------------|---------------------------|
| 工作台 `/` | 仅需登录 |
| Agent 管理 `/agents` | `agent:list` |
| 模型管理 `/models` | `model:list` 或 `provider:list`（见下方说明） |
| Prompt 管理 `/prompts` | `prompt:list` |
| 知识库管理 `/knowledge` | `knowledge:list` |
| 工具管理 `/tools` | `tool:list` |
| 对话日志 `/conversations` | 仅需登录（后端未实现，V2 不做权限码） |
| 数据统计 `/analytics` | 仅需登录（后端未实现，V2 不做权限码） |
| 系统管理 → 用户管理 `/system/users` | `user:list` |
| 系统管理 → 角色管理 `/system/roles` | `role:list` |
| 系统管理 → 权限管理 `/system/permissions` | `permission:list` |
| 其他系统管理子页（API Key/审计/告警/设置） | 仅需登录（后端未实现，V2 不做权限码） |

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
| 业务模块新建/编辑/删除/发布/回滚/测试按钮 | 对应模块权限码（见第 8 节） |
