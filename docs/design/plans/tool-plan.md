# 工具管理模块实施计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成工具注册与编排模块的设计与实施计划：工具 CRUD、启用/禁用、测试调用、Function Calling 定义生成、前端页面与权限控制。

**Architecture:** 后端 `src/modules/tool/` 五件套，数据落 `tools` 表；工具类型支持 `builtin/http_api/custom_function`，配置与 Function Calling 定义以 JSON 存储；前端页面 `/tools`、`/tools/create`、`/tools/:id`（`app/src/pages/tool/`），V2 补 `tool:*` 权限并控制菜单、路由、按钮。

**Tech Stack:** FastAPI + SQLAlchemy 2.0 异步 ORM + Pydantic v2；前端 React 19 + TypeScript + Tailwind + Shadcn UI。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第 7.2、8.3、15 节；`docs/PROJECT_SPEC.md` 第五节、第九节；`docs/design/plans/rbac-plan.md`。

## Global Constraints

- 前后端分离、PC 端；不做移动端与小程序。
- 统一响应 `{ code, message, data }`；分页 `{ items, total, page, page_size }`。
- V2 不改 `tools` 表结构；接口路径与字段保持兼容。
- 所有接口需登录并按第 5 节声明权限码。
- 本计划书只写设计，不写实现代码。

### 范围层级标注（与 `architecture-plan.md` 第 8 节三层范围一致）

| 层级 | 含义 | 本模块对应任务/验收项 |
|------|------|----------------------|
| **V2 必做** | PRD V2 明确要求的 RBAC 内容 | Task 1（权限依赖），Task 3 权限按钮（编辑入口依赖待审批路由），T1、T6 |
| **V2 契约修复** | 不修复会导致 V2 验收无法通过的契约对齐 | 无 |
| **待确认扩展** | 超出 RBAC 范围，需需求方确认后才纳入本次交付；未确认可拆到后续批次 | Task 2（名称唯一校验/类型枚举与 Function Calling 生成/测试参数校验与统计）、T2–T5、Task 3 中 success_rate 展示修正、/tools/:id/edit 路由（待审批） |

> 未获需求方确认的“待确认扩展”项不得默认作为 V2 验收依据；确认后同步写入 PRD 变更记录再实施。

## Review Focus

- **工具名称唯一**：`tools.name` 唯一约束，重复创建应返回可读业务错误而非 500。
- **测试调用参数**：`POST /tools/{id}/test` 接收参数 JSON；参数不是合法 JSON 或缺少必填字段应返回业务错误；调用失败不得导致 500。
- **启停与状态**：启用/禁用仅改变 `status`（`enabled/disabled/error`），并归入 `tool:update` 权限；禁用工具不可被 Agent 使用。
- **`function_definition` 生成**：创建/更新 HTTP API 或自定义函数工具时需生成/保存 OpenAI 格式的 `function_definition`；编辑时同步更新。
- **测试统计**：测试调用后更新 `call_count_7d`、`success_rate`、`avg_latency` 为**本期新增行为**（现有 `ToolService.test_tool` 未更新这三个字段），更新规则：调用次数 +1、成功率按累计成功比例重算为百分数（0–100，保留两位小数）、平均延迟按新耗时取平均；现有详情页 `Detail.tsx` 用 `success_rate * 100` 展示、与列表页及种子数据（如 `98.50`）口径不一致，需统一按百分数直接展示（去掉 `* 100`）。
- **工具类型枚举与编辑契约**：现有前端 `pages/tool/Create.tsx` 默认类型为 `'api'`，而后端与 Mock 使用 `http_api`，需统一为 `builtin/http_api/custom_function`；现有 `ToolUpdate` 不含 `type` 字段，编辑时类型只读展示，不支持修改类型（若后续需要修改类型另行规划）。

---

## 1. 模块边界

| 范围内 | 范围外 |
|--------|--------|
| 工具注册、分页列表、详情、更新、删除 | 内置工具的真实业务实现（如搜索、计算器等由后端内置） |
| 工具启用、禁用、测试调用 | Agent 工具编排选择（见 `agent-plan.md`） |
| 工具配置（HTTP API / 自定义函数）与 Function Calling 定义 | 外部 HTTP 服务的可用性保障 |
| `/tools/**` 页面与权限控制 | 工具调用日志独立页面（暂无模块） |

## 2. 架构设计

### 2.1 调用链路

```
/tools 页面（React）
  → services/tool.ts（getTools / getTool / createTool / updateTool / deleteTool / enableTool / disableTool / testTool）
  → ApiClient（Bearer token）
  → /api/v1/tools/**（src/modules/tool/api.py）
  → require_permission("tool:xxx")
  → ToolService → ToolRepository → tools 表
```

### 2.2 前端路由与权限

| 路由 | 所需权限 | 页面 |
|------|---------|------|
| `/tools`、`/tools/:id` | `tool:list` | 工具列表、工具详情 |
| `/tools/create` | `tool:create` | 创建工具 |
| `/tools/:id/edit` | `tool:update` | 编辑工具（**待审批需求变更**：PRD 第 15 节路由表未列该路由；现有前端 List/Detail 已跳转该路径但 `App.tsx` 无路由。需需求方确认并同步修订 PRD 与路由表后实施；未获确认前不新增该路由，编辑入口暂不提供） |

- 侧边栏"工具管理"：`tool:list`。
- 操作按钮：新建 `tool:create`；编辑/启用/禁用 `tool:update`；删除 `tool:delete`；测试 `tool:test`。

## 3. UI 页面设计（静态原型 HTML + CSS + JavaScript）

原型基线：`docs/ui/v6_tools.html`；设计 token 见 `ui-prototype-plan.md` 第 1.1 节。

| 页面/状态 | 布局要点 | 交互与校验 | 权限态 |
|----------|---------|-----------|--------|
| 工具列表（`/tools`） | 顶部搜索 + 类型筛选 + "注册工具"；表格列：名称、描述、类型标签（内置/HTTP API/自定义函数）、状态（启用绿/禁用灰/异常红）、近 7 天调用次数、成功率、平均延迟、操作（详情/编辑/测试/启用或禁用/删除）；分页 | 搜索防抖；启停切换即时刷新状态；删除二次确认 | 无 `tool:create` 隐藏注册；无 `tool:update` 隐藏编辑与启停；无 `tool:delete` 隐藏删除；无 `tool:test` 隐藏测试 |
| 注册/编辑工具（`/tools/create`、`/tools/:id/edit`） | 表单：名称（唯一）、描述、类型（builtin/http_api/custom_function）、按类型切换配置区（HTTP API：URL、方法、请求头、参数映射；自定义函数：函数定义/参数 schema）、Function Calling 定义预览 | 失焦校验名称与必填项；HTTP URL 格式校验；保存成功跳列表/详情；编辑模式加载原数据回填 | 新建需 `tool:create`；编辑路由 `/tools/:id/edit` 需 `tool:update` |
| 工具详情（`/tools/:id`） | 头部：名称、类型、状态、统计卡片（调用次数、成功率、平均延迟）；操作：编辑/启用或禁用/删除；Tab：配置信息、Function Calling 定义、测试调用 | 测试区输入 JSON 参数，点击测试调用，右侧展示响应结果/错误；JSON 解析失败前端提示 | 编辑/启用/禁用/删除/测试按钮按权限显示 |
| 测试结果态 | 成功：展示返回数据与耗时；失败：展示错误信息 | 请求中 loading，禁用测试按钮 | 需 `tool:test` |
| 空态/错误态 | 无工具引导注册；加载失败重试 | — | 无权限隐藏引导按钮 |

## 4. 数据库设计

### 4.1 概念模型（类图）

```mermaid
classDiagram
    class Tool {
        +id
        +name
        +description
        +type
        +status
        +config
        +function_definition
        +call_count_7d
        +success_rate
        +avg_latency
        +created_by
    }
```

### 4.2 物理模型（ER 图）

```mermaid
erDiagram
    TOOLS {
        bigint id PK
        varchar name UK "200, 工具名称"
        text description "可空"
        varchar type "50: builtin/http_api/custom_function"
        varchar status "50, 默认 disabled: enabled/disabled/error"
        json config "可空, 工具配置（因类型而异）"
        json function_definition "可空, OpenAI Function Calling 格式"
        int call_count_7d "默认 0"
        decimal success_rate "5,2, 默认 0, 成功率 %"
        int avg_latency "默认 0, 平均延迟 ms"
        varchar created_by "100, 可空"
        datetime created_at
        datetime updated_at
    }
```

### 4.3 数据字典

| 字段 | 类型 | 约束/默认 | 说明 |
|------|------|----------|------|
| `id` | BigInt | PK 自增 | 主键 |
| `name` | Varchar(200) | 唯一，必填 | 工具名称 |
| `description` | Text | 可空 | 描述 |
| `type` | Varchar(50) | 必填，枚举 | `builtin/http_api/custom_function` |
| `status` | Varchar(50) | 默认 `disabled` | `enabled/disabled/error` |
| `config` | JSON | 可空 | 按类型的配置（HTTP 地址/方法/请求头/参数映射等） |
| `function_definition` | JSON | 可空 | OpenAI Function Calling 定义 |
| `call_count_7d` | Integer | 默认 0 | 近 7 天调用次数 |
| `success_rate` | Numeric(5,2) | 默认 0 | 成功率 % |
| `avg_latency` | Integer | 默认 0 | 平均延迟 ms |
| `created_by` | Varchar(100) | 可空 | 创建者 |

## 5. 接口与权限码

| 方法 | 路径 | 权限码 | 说明 |
|------|------|--------|------|
| GET | `/api/v1/tools` | `tool:list` | 工具分页列表 |
| GET | `/api/v1/tools/{tool_id}` | `tool:list` | 工具详情 |
| POST | `/api/v1/tools` | `tool:create` | 注册工具 |
| PUT | `/api/v1/tools/{tool_id}` | `tool:update` | 更新工具 |
| POST | `/api/v1/tools/{tool_id}/enable` | `tool:update` | 启用工具 |
| POST | `/api/v1/tools/{tool_id}/disable` | `tool:update` | 禁用工具 |
| POST | `/api/v1/tools/{tool_id}/test` | `tool:test` | 测试工具（请求体 `{ "input": {...} }`；响应字段 `success`、`output`、`error`、`latency_ms`，沿用现有 `ToolTestRequest` / `ToolTestResponse`） |
| DELETE | `/api/v1/tools/{tool_id}` | `tool:delete` | 删除工具 |

## 6. 实施任务

### Task 1: 接口权限保护

**Files:**
- Modify: `src/modules/tool/api.py`
- Test: `test/test_tool.py`
**Interfaces:**
- Consumes: `require_permission`
- Produces: 第 5 节 8 个接口的权限依赖

- [ ] **Step 1:** 列表/详情挂 `tool:list`；创建挂 `tool:create`；更新/启用/禁用挂 `tool:update`；测试挂 `tool:test`；删除挂 `tool:delete`。
- [ ] **Step 2:** 核对未登录 401、已登录无权限 403。
- [ ] **Step 3:** 运行 `pytest` 无回归。

### Task 2: 业务校验与测试调用

**Files:**
- Modify: `src/modules/tool/service.py`、`schema.py`（如需要）
- Test: `test/test_tool.py`
- Modify: `app/src/pages/tool/Create.tsx`（本任务只改类型枚举与默认值；编辑模式交互改动归属 Task 3，避免并行冲突）

**Interfaces:**
- Consumes: 现有创建/更新/测试接口、`ToolTestResponse` schema
- Produces: 名称唯一校验、Function Calling 定义生成、测试参数校验与失败处理

- [ ] **Step 1:** 创建/更新时校验名称唯一，冲突返回可读业务错误；后端校验 `type` 属于 `builtin/http_api/custom_function`（非法返回业务错误）；统一前端工具类型枚举为 `builtin/http_api/custom_function`：将 `Create.tsx` 默认值 `'api'`、下拉选项 `api/function/database` 以及按类型条件渲染分支全部替换为 `builtin/http_api/custom_function`；编辑模式类型只读（`ToolUpdate` 不含 `type`）。
- [ ] **Step 2:** 根据工具类型生成/更新 `function_definition`（OpenAI Function Calling 格式）。
- [ ] **Step 3:** 测试调用：参数 JSON 解析失败或缺少必填返回业务错误；外部调用失败返回可读错误信息，不抛 500（沿用既有错误码：44001 工具已存在、44002 工具不存在；参数非法新增 `44003` 工具测试参数不合法）；成功与失败两条路径均更新统计字段：`call_count_7d += 1`、`success_rate` 按累计成功比例重算并保留两位小数、`avg_latency` 按新耗时取平均。
- [ ] **Step 4:** 补充名称冲突、启停状态、测试调用成功/失败测试。

### Task 3: 前端页面与权限

**Files:**
- Modify: `app/src/pages/tool/List.tsx`、`Create.tsx`、`Detail.tsx`
- Modify: `app/src/App.tsx`（新增 `/tools/:id/edit` 路由，复用 `ToolCreate`，权限 `tool:update`）

> 菜单权限框架由 `rbac-plan.md` Task 8 统一实现，本模块不修改 `DashboardLayout.tsx`；`App.tsx` 仅在 `rbac-plan.md` Task 8 完成路由守卫框架后追加 `/tools/:id/edit` 路由声明并复用 `PermissionRoute`。

**Interfaces:**
- Consumes: `useAuth()`、`hasPermission`、工具服务方法
- Produces: 第 3 节页面与第 2.2 节路由权限

- [ ] **Step 1:** 列表页按权限隐藏注册/启停/删除/测试按钮；编辑入口（跳转 `/tools/:id/edit`）仅在路由变更获批后提供并受 `tool:update` 控制。
- [ ] **Step 2:** 详情页测试区校验 JSON 输入并按权限展示测试按钮与启停按钮；（待确认扩展，获批后执行）修正 `Detail.tsx` 成功率展示为百分数直接展示（与列表页一致，去掉 `* 100`）。
- [ ] **Step 3:** 为 `Create.tsx` 增加编辑模式：通过 `useParams` 获取 `id`，编辑模式（路径含 `:id`）时调用 `getTool(id)` 回填表单、类型只读、提交调用 `updateTool` 后跳详情；创建模式提交调用 `createTool`；标题/按钮文案按模式切换；按类型切换配置表单并预览 Function Calling 定义。
- [ ] **Step 4:** 路由变更获批后，在 `App.tsx` 追加 `/tools/:id/edit` 路由（复用 `ToolCreate`，外层 `PermissionRoute` 权限 `tool:update`）。
- [ ] **Step 5:** 执行 `npm.cmd run build` 与 `npm.cmd run lint` 通过。

### Task 4: 静态原型对照核对（只读）

**Files:**
- Read: `docs/ui/v6_tools.html`

> 原型文件的修改由 `ui-prototype-plan.md` Task 3 主责执行；本任务只做对照核对并反馈差异。

- [ ] **Step 1:** 对照 `ui-prototype-plan.md` Task 3 核对注册表单类型切换、测试失败态与权限隐藏态是否已覆盖；发现差异记录给 `ui-prototype-plan.md` 执行者，不直接修改原型文件。
- [ ] **Step 2:** 浏览器打开原型核对。

## 7. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| T1（V2 必做） | 接口权限 | 8 个接口按第 5 节校验；启用/禁用归 `tool:update` |
| T2（待确认扩展） | 名称唯一 | 重复工具名返回业务错误而非 500 |
| T3（待确认扩展） | 启停 | 启用后状态 `enabled`，禁用后 `disabled`，列表即时刷新 |
| T4（待确认扩展） | 测试调用 | 合法 JSON 参数返回结果/耗时；非法参数与调用失败返回可读业务错误；成功/失败均更新 `call_count_7d`、`success_rate`（百分数两位小数）、`avg_latency` |
| T5（待确认扩展） | 定义生成 | 创建/更新后 `function_definition` 符合 OpenAI Function Calling 格式 |
| T6（V2 必做） | 前端权限 | 菜单、路由、按钮按第 2.2 节与第 3 节控制 |

## 8. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| HTTP API 工具测试依赖外部服务 | 测试不稳定 | 测试用例使用本地桩服务或 mock，断言业务返回结构 |
| 自定义函数无法在服务端直接执行 | 测试调用语义限制 | 按现有实现约定执行/模拟；明确失败信息格式 |
| `config` JSON 结构随类型变化 | 前后端字段不一致 | 在 schema 中按类型定义子结构并校验 |
