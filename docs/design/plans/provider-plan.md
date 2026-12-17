# 供应商管理模块实施计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成模型供应商模块的设计与实施计划：供应商 CRUD、连接测试、前端页面与权限控制，使模型可归属到具体供应商。

**Architecture:** 后端 `src/modules/provider/` 五件套（model / schema / repository / service / api），数据落 `model_providers` 表；前端页面 `/models/providers`（`app/src/pages/model/Providers.tsx`）通过 `services/model.ts` 调用 `/api/v1/providers`；V2 为全部接口补充权限码保护，前端按 `provider:*` 控制菜单入口与按钮。

**Tech Stack:** FastAPI + SQLAlchemy 2.0 异步 ORM + Pydantic v2；前端 React 19 + TypeScript + Tailwind + Shadcn UI。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第 7.2、8.3、15 节；`docs/PROJECT_SPEC.md` 第五节；`docs/design/plans/rbac-plan.md`。

## Global Constraints

- 前后端分离，PC 端 Web 页面；不做移动端与小程序。
- 统一响应 `{ code, message, data }`；分页响应 `{ items, total, page, page_size }`。
- 接口路径与请求/响应字段保持现有契约不变。
- V2 不改 `model_providers` 表结构；`api_key` 的 ORM 注释写有“加密存储”，但当前实现为明文保存，V2 不改存储方式。接口响应不回显明文、更新时留空不覆盖原值属于**待确认扩展项**（获批后实施）。
- 所有接口需登录并声明权限码；白名单与 `/users/me` 除外。
- 本计划书只写设计，不写实现代码。

### 范围层级标注（与 `architecture-plan.md` 第 8 节三层范围一致）

| 层级 | 含义 | 本模块对应任务/验收项 |
|------|------|----------------------|
| **V2 必做** | PRD V2 明确要求的 RBAC 内容 | Task 1（权限依赖），P1、P5 |
| **V2 契约修复** | 不修复会导致 V2 验收无法通过的契约对齐 | 无 |
| **待确认扩展** | 超出 RBAC 范围，需需求方确认后才纳入本次交付；未确认可拆到后续批次 | Task 2（API Key 不回显/空值保留、model_count、枚举与 URL 校验）、P2–P4、P6 |

> 未获需求方确认的“待确认扩展”项不得默认作为 V2 验收依据；确认后同步写入 PRD 变更记录再实施。

## Review Focus

- **删除供应商的级联**：删除供应商会级联删除其下模型（`models.provider_id` CASCADE）；若该模型被 Agent 引用，`agents.model_id` 置空。前端删除确认需提示影响模型数量。
- **API Key 泄露**：列表/详情响应不得返回明文 `api_key`；更新时留空表示不修改原密钥。
- **连接测试失败语义**：`POST /api/v1/providers/{id}/test` 失败应更新状态为 `error` 并返回明确失败信息，不能抛 500。
- **仅 `provider:list` 的用户**：可查看供应商页，但测试连接按钮需 `provider:test`、CRUD 按钮按各自权限隐藏。
- **端点地址与类型校验**：`type` 仅允许 `openai/anthropic/aliyun/azure/local/custom`，`endpoint` 必填。

---

## 1. 模块边界

| 范围内 | 范围外 |
|--------|--------|
| 供应商创建、列表（分页/搜索）、详情、更新、删除 | 模型 CRUD（见 `model-plan.md`） |
| 供应商连接测试与状态维护 | 实际大模型调用计费、密钥轮换 |
| `/models/providers` 页面与权限控制 | 独立供应商菜单（入口在模型管理内） |

## 2. 架构设计

### 2.1 调用链路

```
/models/providers 页面（React）
  → services/model.ts / services/api/model.ts（getProviders / getProvider / createProvider / updateProvider / deleteProvider / testProviderConnection）
  → ApiClient（Bearer token）
  → /api/v1/providers/**（src/modules/provider/api.py）
  → require_permission("provider:xxx")
  → ProviderService → ProviderRepository → model_providers 表
```

### 2.2 前端入口规则

- 侧边栏"模型管理"菜单：`model:list` 或 `provider:list` 任一存在即显示；仅有 `provider:list` 时点击直达 `/models/providers`。
- 模型管理页内"供应商管理"入口：需 `provider:list`。
- 路由 `/models/providers`：所需权限 `provider:list`。
- 供应商页操作按钮：新建 `provider:create`、编辑 `provider:update`、删除 `provider:delete`、测试连接 `provider:test`。

## 3. UI 页面设计（静态原型 HTML + CSS + JavaScript）

原型基线：`docs/ui/v3_models.html`（含供应商区域）与 `docs/ui/v9_system.html` 的表格/弹窗样式；设计 token 见 `ui-prototype-plan.md` 第 1.1 节。

| 页面/状态 | 布局要点 | 交互与校验 | 权限态 |
|----------|---------|-----------|--------|
| 供应商列表（`/models/providers`） | 顶部搜索框 + "新建供应商"按钮；统计卡片（供应商总数、已连接、异常）；表格列：名称、类型标签、状态标签（已连接绿/未连接灰/异常红）、端点（超长截断）、模型数、操作（测试连接/编辑/删除） | 搜索按名称过滤；状态变化即时刷新标签；分页 | 无 `provider:create` 隐藏新建；无 `provider:test` 隐藏测试；无 `provider:update` 隐藏编辑；无 `provider:delete` 隐藏删除 |
| 新建/编辑供应商弹窗 | 字段：名称（必填）、类型（下拉：OpenAI/Anthropic/阿里云/Azure/本地/自定义）、端点地址（必填，URL 格式）、API Key（密码输入，编辑时留空表示不修改）、描述 | 失焦校验；保存中禁用按钮；失败 Toast；编辑时类型与端点回填 | 仅 `provider:create` / `provider:update` 可打开 |
| 测试连接 | 行内按钮或操作菜单；触发后按钮 loading，返回成功/失败 Toast，并更新状态标签 | 失败时展示失败原因摘要 | 需 `provider:test` |
| 删除确认弹窗 | 提示将级联删除该供应商下 N 个模型，删除按钮红色 | 确认后刷新列表；取消关闭 | 需 `provider:delete` |
| 空态 / 错误态 | 空态：引导"新建供应商"；加载失败：重试按钮 | — | 无新建权限时隐藏引导按钮 |

## 4. 数据库设计

### 4.1 概念模型（类图）

```mermaid
classDiagram
    class ModelProvider {
        +id
        +name
        +type
        +status
        +endpoint
        +api_key
        +description
    }
    class LLMModel {
        +id
        +name
        +model_id
        +provider_id
    }
    ModelProvider "1" --> "*" LLMModel : 提供
```

### 4.2 物理模型（ER 图）

```mermaid
erDiagram
    MODEL_PROVIDERS ||--o{ MODELS : "提供"
    MODELS {
        bigint id PK
        bigint provider_id FK "model_providers.id CASCADE"
        varchar model_id UK "模型标识"
    }
    MODEL_PROVIDERS {
        bigint id PK
        varchar name "100, 供应商名称"
        varchar type "50: openai/anthropic/aliyun/azure/local/custom"
        varchar status "50, 默认 disconnected: connected/disconnected/error"
        varchar endpoint "500, API 端点"
        text api_key "可空, ORM注释标注加密存储，当前实际明文"
        varchar description "500, 可空"
        datetime created_at
        datetime updated_at
    }
```

### 4.3 数据字典

| 字段 | 类型 | 约束/默认 | 说明 |
|------|------|----------|------|
| `id` | BigInt（SQLite Int） | PK 自增 | 主键 |
| `name` | Varchar(100) | 必填 | 供应商名称 |
| `type` | Varchar(50) | 必填，枚举 | 供应商类型 |
| `status` | Varchar(50) | 默认 `disconnected` | `connected/disconnected/error` |
| `endpoint` | Varchar(500) | 必填 | API 端点地址 |
| `api_key` | Text | 可空 | API 密钥（ORM 注释为加密存储，当前实际明文保存；V2 不改存储方式，响应不回显） |
| `description` | Varchar(500) | 可空 | 描述 |
| `created_at` / `updated_at` | DateTime | 数据库自动维护 | 时间戳 |

## 5. 接口与权限码

| 方法 | 路径 | 权限码 | 说明 |
|------|------|--------|------|
| GET | `/api/v1/providers` | `provider:list` | 供应商分页列表 |
| GET | `/api/v1/providers/{provider_id}` | `provider:list` | 供应商详情 |
| POST | `/api/v1/providers` | `provider:create` | 创建供应商 |
| PUT | `/api/v1/providers/{provider_id}` | `provider:update` | 更新供应商 |
| DELETE | `/api/v1/providers/{provider_id}` | `provider:delete` | 删除供应商 |
| POST | `/api/v1/providers/{provider_id}/test` | `provider:test` | 测试连接 |

## 6. 实施任务

### Task 1: 接口权限保护

**Files:**
- Modify: `src/modules/provider/api.py`

**Interfaces:**
- Consumes: `require_permission`（`src/core/permissions.py`）
- Produces: 第 5 节 6 个接口的权限依赖

- [ ] **Step 1:** 按第 5 节为 6 个接口逐一添加对应权限依赖。
- [ ] **Step 2:** 核对未登录返回 401、已登录无权限返回 403。
- [ ] **Step 3:** 运行 `pytest` 确认无回归。

### Task 2: 权限与安全细节

**Files:**
- Modify: `src/modules/provider/schema.py`、`service.py`、`api.py`、`repository.py`（新增按供应商统计模型数查询）
- Modify: `app/src/services/api/model.ts`（清理 `ProviderRead.api_key` 字段）、`app/src/pages/model/Providers.tsx`
- Test: `test/test_provider.py`

**Interfaces:**
- Consumes: 现有 `ProviderRead`、`ProviderCreate`、`ProviderUpdate`
- Produces: API Key 不回显；更新时留空不改密钥；测试连接失败返回业务结果并更新状态

- [ ] **Step 1:** 核对响应 schema 不包含 `api_key` 明文；同步清理前端 `ProviderRead` 类型中的 `api_key` 字段，并修正 `Providers.tsx` 编辑逻辑不再读取 `provider.api_key`（编辑留空表示不修改）。
- [ ] **Step 2:** 修改更新逻辑：`api_key` 为 `None` 或空字符串时均保留原值（当前实现仅判断 `is not None`，空字符串会覆盖原值）。
- [ ] **Step 3:** 核对测试连接失败时状态置 `error` 并返回可读消息，不抛 500（沿用既有错误码：40001 供应商已存在、40002 供应商不存在）。
- [ ] **Step 4:** 在 `ProviderRepository` 新增按供应商统计模型数查询（`GROUP BY provider_id` 一次聚合查询，避免逐行 N+1）。统一签名约定：
  - 新增内部方法 `_get_provider_or_raise(provider_id) -> ModelProvider`（返回 ORM 对象），供 `update_provider`、`delete_provider`、`test_connection` 内部复用；
  - 对外方法 `list_providers -> PageResult[ProviderRead]`、`get_provider -> ProviderRead`、`update_provider -> ProviderRead`、`create_provider -> ProviderRead` 均返回 `ProviderRead`，通过 `to_read(provider, model_count)` 组装（`model_count` 由统计查询得到）；
  - `api.py` 直接返回 Service 结果，不再重复 `ProviderRead.model_validate`。
- [ ] **Step 5:** 在 `schema.py`/`service.py` 校验 `type` 属于 `openai/anthropic/aliyun/azure/local/custom`，`endpoint` 必填且为 http/https URL；非法输入返回可读业务错误。
- [ ] **Step 6:** 补充测试：非法 type、非法 endpoint、`model_count` 统计、`api_key` 不回显与更新留空不覆盖。

### Task 3: 前端页面与权限控制

**Files:**
- Modify: `app/src/pages/model/Providers.tsx`
- Modify: `app/src/pages/model/List.tsx`（供应商入口按 `provider:list` 显示）

> 菜单权限框架（含模型管理菜单分支）由 `rbac-plan.md` Task 8 统一实现，本模块不修改 `DashboardLayout.tsx`。

**Interfaces:**
- Consumes: `useAuth()`、`hasPermission`、供应商服务方法
- Produces: 第 3 节页面与权限态

- [ ] **Step 1:** 按第 3 节核对页面布局、搜索、分页、弹窗与校验。
- [ ] **Step 2:** 按权限表控制新建/编辑/删除/测试连接按钮显示。
- [ ] **Step 3:** 对照验证"仅 `provider:list` 时模型管理菜单直达 `/models/providers`"已由 `rbac-plan.md` Task 8 主责实现（本模块不修改 `DashboardLayout.tsx`）。
- [ ] **Step 4:** 执行 `npm.cmd run build` 与 `npm.cmd run lint` 通过。

### Task 4: 静态原型对照核对（只读）

**Files:**
- Read: `docs/ui/v3_models.html`

> 原型文件的修改由 `ui-prototype-plan.md` Task 3 主责执行；本任务只做对照核对并反馈差异。

- [ ] **Step 1:** 对照 `ui-prototype-plan.md` Task 3 核对供应商列表、新建/编辑弹窗、删除确认与权限隐藏态是否已覆盖；发现差异记录给 `ui-prototype-plan.md` 执行者，不直接修改原型文件。
- [ ] **Step 2:** 浏览器打开原型核对布局与交互。

## 7. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| P1（V2 必做） | 接口权限 | 6 个接口分别按第 5 节权限码校验；无权限返回 403 |
| P2（待确认扩展） | 连接测试 | `provider:test` 用户可测试并看到成功/失败反馈与状态更新 |
| P3（待确认扩展） | 密钥安全 | 列表/详情不返回明文 API Key；编辑留空不覆盖原密钥 |
| P4（待确认扩展） | 级联提示 | 删除确认提示影响模型数量；供应商列表/详情的 `model_count` 为真实关联模型数；删除后其下模型被级联删除、Agent 引用置空（SQLite 下需启用外键约束，见 `database-plan.md`） |
| P5（V2 必做） | 前端菜单 | 仅 `provider:list` 时模型管理菜单直达 `/models/providers`；按钮按权限隐藏 |
| P6（待确认扩展） | 枚举与端点校验 | `type` 非六种枚举、`endpoint` 为空或非 http/https URL 时返回可读业务错误 |

## 8. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| 连接测试依赖外部服务网络 | 本地/离线环境测试不稳定 | 测试用例以 mock 外部请求或断言业务返回结构为主 |
| 删除供应商误删模型 | 模型与 Agent 配置受影响 | 删除确认明确提示模型数量；依赖数据库级联与 `SET NULL` |
| 老数据中 `api_key` 明文 | 安全风险 | 响应层统一剔除；后续版本再规划密钥加密迁移 |
