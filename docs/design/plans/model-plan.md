# 模型管理模块实施计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成大语言模型管理模块的设计与实施计划：模型 CRUD、能力/价格/状态管理、前端页面与权限控制，并支撑 Agent 关联模型。

**Architecture:** 后端 `src/modules/model/` 五件套，数据落 `models` 表，通过 `provider_id` 外键关联 `model_providers`（`lazy="selectin"` 预加载供应商）；前端页面 `/models`、`/models/create`、`/models/:id/edit`、`/models/:id/test`（`app/src/pages/model/`），V2 为接口补充 `model:*` 权限并控制菜单/路由/按钮。

**Tech Stack:** FastAPI + SQLAlchemy 2.0 异步 ORM + Pydantic v2；前端 React 19 + TypeScript + Tailwind + Shadcn UI。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第 7.2、8.3、15 节；`docs/PROJECT_SPEC.md` 第五节；`docs/design/plans/rbac-plan.md`。

## Global Constraints

- 前后端分离、PC 端；不做移动端与小程序。
- 统一响应 `{ code, message, data }`；分页 `{ items, total, page, page_size }`。
- V2 不改 `models` 表结构；接口契约与现有字段保持兼容。
- 所有接口需登录并按第 5 节声明权限码。
- 本计划书只写设计，不写实现代码。

### 范围层级标注（与 `architecture-plan.md` 第 8 节三层范围一致）

| 层级 | 含义 | 本模块对应任务/验收项 |
|------|------|----------------------|
| **V2 必做** | PRD V2 明确要求的 RBAC 内容 | Task 1（权限依赖），Task 3 权限按钮，M1、M4 |
| **V2 契约修复** | 不修复会导致 V2 验收无法通过的契约对齐 | 无（M3 依赖 database-plan Task 2 外键） |
| **待确认扩展** | 超出 RBAC 范围，需需求方确认后才纳入本次交付；未确认可拆到后续批次 | Task 2（唯一校验补测/只读/默认模型规则/能力标签与货币对齐）、M2、M3、M5 |

> 未获需求方确认的“待确认扩展”项不得默认作为 V2 验收依据；确认后同步写入 PRD 变更记录再实施。

## Review Focus

- **`model_id` 唯一约束冲突**：创建时重复的模型标识符（如 `gpt-4`）应返回明确业务错误，不能 500；编辑时模型标识与所属供应商只读（现有 `ModelUpdate` 不含这两个字段）。
- **删除模型对 Agent 的影响**：`agents.model_id` 为 `SET NULL`，删除模型后关联 Agent 仍存在但 `model_id` 为空，页面需能展示"未绑定模型"而不报错。
- **默认模型标记**：`is_default=true` 的模型列表展示"默认"标签；若支持唯一默认，切换默认时需处理原默认模型。
- **能力标签格式**：数据库列 `capabilities` 为逗号分隔字符串（如 `function_call,vision,streaming`）；API 层 `ModelCreate`/`ModelUpdate`/`ModelRead` 的 `capabilities` 均为 `string[]`，由现有 Service 负责与逗号字符串互转，沿用该契约。
- **仅 `provider:list` 无 `model:list`**：模型管理菜单直达供应商页，不得反向暴露模型列表接口。

---

## 1. 模块边界

| 范围内 | 范围外 |
|--------|--------|
| 模型创建、分页列表、详情、更新、删除 | 供应商管理（见 `provider-plan.md`） |
| 模型能力标签、上下文窗口、价格、状态、默认标记 | 模型推理调用网关、用量计费统计（数据统计模块） |
| `/models`、`/models/create`、`/models/:id/edit`、`/models/:id/test` 页面 | 模型连通性真实测试实现（现有测试页按已有约定） |

## 2. 架构设计

### 2.1 调用链路

```
/models 页面（React）
  → services/model.ts（getModels / getModel / createModel / updateModel / deleteModel；供应商相关：getProviders / getProvider / createProvider / updateProvider / deleteProvider / testProviderConnection）
  → ApiClient（Bearer token）
  → /api/v1/models/**（src/modules/model/api.py）
  → require_permission("model:xxx")
  → ModelService → ModelRepository → models 表（selectin 加载 provider）
```

### 2.2 前端路由与权限

| 路由 | 所需权限 | 页面 |
|------|---------|------|
| `/models`、`/models/:id/test` | `model:list` | 模型列表、模型测试（仅前端展示/按现有 Mock 约定，V2 不新增后端测试接口与权限码） |
| `/models/create` | `model:create` | 创建模型 |
| `/models/:id/edit` | `model:update` | 编辑模型 |
| `/models/providers` | `provider:list` | 供应商管理 |

> 模型测试页 `/models/:id/test` 仅作为前端展示页面（加载模型详情展示测试输入/结果示意，不调用真实推理接口）；PRD 与 `src/modules/model/api.py` 均无模型测试接口，V2 不新增该接口与权限码。

- 侧边栏"模型管理"：`model:list` 或 `provider:list` 任一存在即显示；两者都有时进 `/models`，仅 `provider:list` 时直达 `/models/providers`。
- 列表页按钮：新建 `model:create`、编辑 `model:update`、删除 `model:delete`。

## 3. UI 页面设计（静态原型 HTML + CSS + JavaScript）

原型基线：`docs/ui/v3_models.html`；设计 token 见 `ui-prototype-plan.md` 第 1.1 节。

| 页面/状态 | 布局要点 | 交互与校验 | 权限态 |
|----------|---------|-----------|--------|
| 模型列表（`/models`） | 顶部统计卡片（模型总数、可用数、默认模型）；搜索框 + 类型/供应商筛选 + "新建模型"；表格列：名称、模型标识、供应商、能力标签、上下文长度、状态（可用绿/不可用灰/限流黄）、输入/输出价格、默认标记、操作（测试/编辑/删除） | 搜索防抖；分页；状态与能力用标签展示；删除二次确认提示"关联 Agent 将解除模型绑定" | 无 `model:create` 隐藏新建；无 `model:update` 隐藏编辑；无 `model:delete` 隐藏删除；仅 `model:list` 可查看与进入测试页 |
| 创建/编辑模型（`/models/create`、`/models/:id/edit`） | 表单：名称、模型标识（唯一，仅创建可填）、所属供应商（下拉，仅创建可选）、能力标签（多选：function_call/vision/streaming）、上下文长度、状态（仅编辑模式可改，`ModelCreate` 不含 `status`，创建默认 `available`）、输入/输出价格与货币、是否默认、描述 | 失焦校验；模型标识唯一性由后端错误提示；价格非负；保存成功跳回列表 | 进入需 `model:create` / `model:update` |
| 模型测试（`/models/:id/test`） | 模型信息摘要 + 测试输入区 + 结果区 | 加载模型详情；失败展示错误信息与返回按钮 | 需 `model:list` |
| 空态/错误态 | 无模型时引导新建（需权限）；无供应商时提示先到供应商页创建 | 加载失败重试 | 无 `model:create` 时隐藏引导 |

## 4. 数据库设计

### 4.1 概念模型（类图）

```mermaid
classDiagram
    class LLMModel {
        +id
        +name
        +model_id
        +provider_id
        +capabilities
        +context_length
        +status
        +input_price
        +output_price
        +currency
        +is_default
        +description
    }
    class ModelProvider {
        +id
        +name
        +type
    }
    class Agent {
        +id
        +name
        +model_id
    }
    ModelProvider "1" --> "*" LLMModel : 提供
    LLMModel "0..1" --> "*" Agent : 被引用
```

### 4.2 物理模型（ER 图）

```mermaid
erDiagram
    MODEL_PROVIDERS ||--o{ MODELS : "提供"
    MODELS |o--o{ AGENTS : "被引用"
    MODEL_PROVIDERS {
        bigint id PK
        varchar name "供应商名称"
        varchar type "供应商类型"
    }
    AGENTS {
        bigint id PK
        bigint model_id FK "models.id SET NULL, 可空"
        varchar name "Agent 名称"
    }

    MODELS {
        bigint id PK
        varchar name "100, 显示名称"
        varchar model_id UK "100, 唯一模型标识符"
        bigint provider_id FK "model_providers.id CASCADE"
        varchar capabilities "500, 可空, 逗号分隔"
        int context_length "默认 4096"
        varchar status "50, 默认 available: available/unavailable/rate_limited"
        decimal input_price "10,6, 默认 0, 每1K tokens"
        decimal output_price "10,6, 默认 0, 每1K tokens"
        varchar currency "10, 默认 USD"
        boolean is_default "默认 false"
        text description "可空"
        datetime created_at
        datetime updated_at
    }
```

### 4.3 数据字典

| 字段 | 类型 | 约束/默认 | 说明 |
|------|------|----------|------|
| `id` | BigInt | PK 自增 | 主键 |
| `name` | Varchar(100) | 必填 | 显示名称 |
| `model_id` | Varchar(100) | 唯一，必填 | 模型标识符，如 `gpt-4` |
| `provider_id` | BigInt | FK → `model_providers.id`，CASCADE | 所属供应商 |
| `capabilities` | Varchar(500) | 可空 | 逗号分隔能力标签 |
| `context_length` | Integer | 默认 4096 | 上下文窗口 |
| `status` | Varchar(50) | 默认 `available` | `available/unavailable/rate_limited` |
| `input_price` / `output_price` | Numeric(10,6) | 默认 0 | 每 1K tokens 价格 |
| `currency` | Varchar(10) | 默认 `USD` | 货币单位 |
| `is_default` | Boolean | 默认 `false` | 默认模型 |
| `description` | Text | 可空 | 描述 |

## 5. 接口与权限码

| 方法 | 路径 | 权限码 | 说明 |
|------|------|--------|------|
| GET | `/api/v1/models` | `model:list` | 模型分页列表 |
| GET | `/api/v1/models/{model_id}` | `model:list` | 模型详情 |
| POST | `/api/v1/models` | `model:create` | 添加模型 |
| PUT | `/api/v1/models/{model_id}` | `model:update` | 更新模型 |
| DELETE | `/api/v1/models/{model_id}` | `model:delete` | 删除模型 |

> 路径参数 `{model_id}` 指数据库主键 ID；模型标识符字段名为 `model_id`（历史命名），计划中保持接口现状不变。

## 6. 实施任务

### Task 1: 接口权限保护

**Files:**
- Modify: `src/modules/model/api.py`
- Test: `test/test_model.py`
**Interfaces:**
- Consumes: `require_permission`
- Produces: 第 5 节 5 个接口的权限依赖

- [ ] **Step 1:** 为列表/详情挂 `model:list`，创建挂 `model:create`，更新挂 `model:update`，删除挂 `model:delete`。
- [ ] **Step 2:** 验证未登录 401、已登录无权限 403。
- [ ] **Step 3:** 运行 `pytest` 无回归。

### Task 2: 业务校验补齐

**Files:**
- Modify: `src/modules/model/service.py`、`src/modules/model/schema.py`
- Test: `test/test_model.py`

**Interfaces:**
- Consumes: 现有 `ModelCreate`、`ModelUpdate`、`ModelRead`
- Produces: 唯一标识冲突业务错误、供应商存在性校验、默认模型处理

- [ ] **Step 1:** 创建时校验 `model_id` 唯一（现有 `ModelService` 已实现 41001，核对并补测试），冲突返回可读业务错误；编辑页将模型标识与所属供应商设为只读（现有 `ModelUpdate` 不含 `model_id`/`provider_id`，更新接口不可修改这两项），前端同步禁用对应输入；创建表单不展示"状态"字段（`ModelCreate` 无 `status`，创建默认 `available`），仅编辑模式可改。
- [ ] **Step 2:** 创建时校验 `provider_id` 存在；不存在返回业务错误。
- [ ] **Step 3:** 设置 `is_default=true` 时清除其他模型的默认标记（同一时间仅一个默认模型，沿用现有 `ModelService` 行为），保证列表展示正确。
- [ ] **Step 4:** 补充对应测试。

### Task 3: 前端页面与权限

**Files:**
- Modify: `app/src/pages/model/List.tsx`、`Create.tsx`、`Test.tsx`

> 菜单权限框架（含"模型管理"菜单 `model:list` 或 `provider:list` 显示条件）由 `rbac-plan.md` Task 8 统一实现，本模块不修改 `DashboardLayout.tsx`。

**Interfaces:**
- Consumes: `useAuth()`、`hasPermission`、模型服务方法
- Produces: 第 3 节页面与第 2.2 节路由权限

- [ ] **Step 1:** 列表页按权限隐藏新建/编辑/删除按钮；删除确认提示影响。
- [ ] **Step 2:** 创建/编辑页回填模型数据与供应商下拉；编辑模式下模型标识与所属供应商只读不可修改；错误展示业务消息。
- [ ] **Step 2.1:** （待确认扩展，获批后执行）对齐前端契约：能力标签选项与种子/后端对齐（`function_call` 而非 `function_calling`，选项需包含种子与 Mock 实际使用的 `function_call/vision/streaming/long_context`，并保留 `chat/completion/embedding/image/audio` 等现有选项；编辑回填时保留未知标签不丢失）；货币下拉改为 `USD/CNY`（当前 `Create.tsx` 的 `K/M/1K tokens` 选项与列表 `${input_price}/${currency}` 展示冲突，`currency` 默认应为 `USD`）。
- [ ] **Step 3:** 对照验证菜单显示条件 `model:list` 或 `provider:list` 已由 `rbac-plan.md` Task 8 主责实现（本模块不修改 `DashboardLayout.tsx`）。
- [ ] **Step 4:** 执行 `npm.cmd run build` 与 `npm.cmd run lint` 通过。

### Task 4: 静态原型对照核对（只读）

**Files:**
- Read: `docs/ui/v3_models.html`

> 原型文件的修改由 `ui-prototype-plan.md` Task 3 主责执行；本任务只做对照核对并反馈差异。

- [ ] **Step 1:** 对照 `ui-prototype-plan.md` Task 3 核对模型创建/编辑表单、测试页与权限隐藏态是否已覆盖；发现差异记录给 `ui-prototype-plan.md` 执行者，不直接修改原型文件。
- [ ] **Step 2:** 浏览器打开原型核对布局与交互。

## 7. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| M1（V2 必做） | 接口权限 | 5 个接口按第 5 节校验；无权限 403、未登录 401 |
| M2（待确认扩展） | 唯一约束 | 创建时重复模型标识返回业务错误而非 500；编辑时模型标识/供应商只读 |
| M3（待确认扩展） | 删除影响 | 删除模型后关联 Agent 保留且 `model_id` 为空 |
| M4（V2 必做） | 前端权限 | 菜单、路由、按钮按第 2.2 节与第 3 节控制 |
| M5（待确认扩展） | 业务字段 | 能力标签、价格、状态正确展示与保存；同一时间仅一个默认模型，设置新默认自动取消旧默认 |

## 8. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| `model_id` 字段名与路径参数 `{model_id}` 语义混淆 | 接口调用误解 | 接口契约保持不变，在计划与文档中明确区分 |
| 删除供应商导致模型级联消失 | 用户预期不符 | 供应商删除确认提示模型数量；模型删除提示 Agent 解绑 |
| 默认模型存在多个 | 前端展示歧义 | 保持现有约定并在服务层统一处理，测试覆盖 |
