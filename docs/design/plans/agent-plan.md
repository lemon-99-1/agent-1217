# Agent 管理模块实施计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成 Agent 全生命周期管理模块的设计与实施计划：Agent CRUD、配置管理、启动/停止、发布与版本管理、回滚、监控/测试页面与权限控制。

**Architecture:** 后端 `src/modules/agent/` 五件套，数据落 `agents` 与 `agent_versions` 两表；Agent 通过 `model_id`（可空、`SET NULL`）关联模型，`config` JSON 保存模型参数/系统提示词/RAG/工具/高级设置；发布生成 `agent_versions` 配置快照并置当前版本，回滚恢复指定版本配置；前端页面 `/agents/**`（`app/src/pages/agent/`），V2 补 `agent:*` 权限并控制菜单、路由、按钮。

**Tech Stack:** FastAPI + SQLAlchemy 2.0 异步 ORM + Pydantic v2；前端 React 19 + TypeScript + Tailwind + Shadcn UI。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第 7.2、8.3、15 节；`docs/PROJECT_SPEC.md` 第五节、第九节；`docs/design/plans/rbac-plan.md`。

## Global Constraints

- 前后端分离、PC 端；不做移动端与小程序。
- 统一响应 `{ code, message, data }`；分页 `{ items, total, page, page_size }`。
- V2 不改 `agents`、`agent_versions` 表结构；接口路径与字段保持兼容。
- 所有接口需登录并按第 5 节声明权限码；通配权限 `agent:*` 必须覆盖本模块全部接口。
- 本计划书只写设计，不写实现代码。

### 范围层级标注（与 `architecture-plan.md` 第 8 节三层范围一致）

| 层级 | 含义 | 本模块对应任务/验收项 |
|------|------|----------------------|
| **V2 必做** | PRD V2 明确要求的 RBAC 内容 | Task 1（权限依赖），Task 3 权限按钮，AG1、AG6 |
| **V2 契约修复** | 不修复会导致 V2 验收无法通过的契约对齐 | AG4（回滚请求体对齐 `version_id`） |
| **待确认扩展** | 超出 RBAC 范围，需需求方确认后才纳入本次交付；未确认可拆到后续批次 | Task 2 Step 1/2/4/5/7/8（状态流转、配置嵌套与存量归一化、类型枚举、model_id 解绑）、AG2、AG3、AG5、AG7、Detail 成功率展示修正 |

> 未获需求方确认的“待确认扩展”项不得默认作为 V2 验收依据；确认后同步写入 PRD 变更记录再实施。

## Review Focus

- **状态机**：`status` 取值 `active/inactive/error/draft`；启动/停止操作需校验当前状态并给出可读错误（如已启动再启动、草稿未配置模型等按现有约定）。
- **版本快照**：发布时把当前 `agents.config` 深拷贝到 `agent_versions.config`，同一 Agent 只保留一条 `is_current=true`；版本号递增规则统一。
- **回滚**：回滚请求体以后端现有契约为准 `{ "version_id": int }`（`RollbackRequest.version_id`）；现有前端 `services/api/agent.ts` 发送的是 `{ version }`，而 `Versions.tsx` 已持有 `versionId`，必须同步改为发送 `version_id`（含 Mock 服务与页面调用），否则真实模式下回滚必然失败。回滚后 `agents.config`、`agents.version` 与目标版本一致，历史版本不删除；回滚不影响 `model_id`。
- **模型被删除**：`model_id` 为 `SET NULL`，Agent 仍可查看；测试/启动时若无模型需返回明确提示。
- **路由权限粒度**：`/agents/create` 只需 `agent:create`，`/agents/:id/edit` 只需 `agent:update`，守卫不额外要求 `agent:list`；直接输入 URL 访问需生效。
- **Agent 类型枚举对齐**：现有前端 `pages/agent/Create.tsx` 选项使用 `conversational`/`analytical`，而后端与 ER 约定为 `conversation/tool/analysis/creative/workflow`；需统一为后端五种枚举并在服务端校验非法值。`agents.model_id` 为模型绑定唯一来源，`config.model.modelId` 仅作配置展示/副本，保存时以顶层 `model_id` 为准；`AgentUpdate` 需支持将 `model_id` 显式置空实现解绑——服务层用 `model_fields_set`（或 `exclude_unset`）区分"未传字段"与"显式传 `null`"（当前 `is not None` 判断无法解绑），前端 `services/api/agent.ts` 的 `model_id` 类型改为 `number | null` 并在解绑时提交 `null`。
- **展示单位统一**：现有 `Detail.tsx` 用 `success_rate * 100` 展示，而列表页与种子数据按百分数（如 `98.50`）展示，需统一为百分数直接展示（去掉 `* 100`）。
- **配置 JSON 结构与后端 schema 对齐**：现有后端 `AgentConfigSchema` 为嵌套结构（`model` / `prompt` / `rag` / `tools` / `advanced`），而前端 `pages/agent/Create.tsx` 发送平铺字段（如 `system_prompt` 等）；Pydantic 会忽略未知字段导致配置丢失。**已定方案**：以现有后端嵌套结构为准，改造前端按嵌套结构提交与回填，不改后端 schema（见 Task 2 Step 5）。

---

## 1. 模块边界

| 范围内 | 范围外 |
|--------|--------|
| Agent 创建、分页列表、详情、更新、删除 | 真实对话推理执行引擎（对话日志模块） |
| 启动、停止、发布、版本列表、回滚 | 模型管理（`model-plan.md`）、工具管理（`tool-plan.md`） |
| 配置（模型/提示词/RAG/工具/高级项）管理与统计展示 | 监控指标采集后端（页面按现有数据结构展示） |
| `/agents/**` 页面与权限控制 | 长期运行调度与告警 |

## 2. 架构设计

### 2.1 调用链路

```
/agents 页面（React）
  → services/agent.ts（getAgents / getAgent / createAgent / updateAgent / deleteAgent / startAgent / stopAgent / publishAgent / getAgentVersions / rollbackAgent）
  → ApiClient（Bearer token）
  → /api/v1/agents/**（src/modules/agent/api.py）
  → require_permission("agent:xxx")
  → AgentService → AgentRepository → agents / agent_versions
```

### 2.2 前端路由与权限

| 路由 | 所需权限 | 页面 |
|------|---------|------|
| `/agents`、`/agents/:id`、`/agents/:id/test`、`/agents/:id/versions`、`/agents/:id/monitor` | `agent:list` | 列表、详情、测试、版本、监控 |
| `/agents/create` | `agent:create` | 创建 Agent |
| `/agents/:id/edit` | `agent:update` | 编辑 Agent |

- 侧边栏"Agent 管理"：`agent:list`。
- 操作按钮：新建 `agent:create`；编辑 `agent:update`；删除 `agent:delete`；启动 `agent:start`；停止 `agent:stop`；发布 `agent:publish`；回滚 `agent:rollback`；测试页入口按 `agent:list` 可见（测试执行如需独立权限码 V2 不新增）。

## 3. UI 页面设计（静态原型 HTML + CSS + JavaScript）

原型基线：`docs/ui/v2_agents.html`；设计 token 见 `ui-prototype-plan.md` 第 1.1 节。

| 页面/状态 | 布局要点 | 交互与校验 | 权限态 |
|----------|---------|-----------|--------|
| Agent 列表（`/agents`） | 统计卡片（Agent 总数、运行中、草稿、异常）；搜索 + 类型筛选 + 状态筛选 + "新建 Agent"；卡片/表格列：名称、类型标签、状态标签（运行中绿/未激活灰/异常红/草稿黄）、关联模型、当前版本、近 7 天调用、成功率、操作（详情/编辑/启动或停止/删除）；分页 | 搜索防抖；启停后刷新状态；删除二次确认；切换筛选重置页码 | 无 `agent:create` 隐藏新建；无 `agent:update` 隐藏编辑；无 `agent:delete` 隐藏删除；无 `agent:start`/`agent:stop` 隐藏对应启停按钮 |
| 创建/编辑 Agent（`/agents/create`、`/agents/:id/edit`） | 分区表单（提交与回填均使用嵌套 `config`）：模型参数（`config.model`：`modelId`、`temperature`、`maxTokens`、`topP`）；系统提示词（`config.prompt.systemPrompt`、`promptTemplateId`）；RAG 配置（`config.rag`：`enabled`、`knowledgeBaseIds` 等）；工具（`config.tools`：`enabled`、`toolIds`）；高级设置（`config.advanced`：`welcomeMessage`、`suggestedQuestions` 等） | 名称必填；数值范围校验；模型/知识库/工具数据加载失败可重试；保存成功跳详情；编辑回填 `config` | 新建需 `agent:create`；编辑需 `agent:update` |
| Agent 详情（`/agents/:id`） | 头部：名称、状态、版本、操作按钮（编辑/启动或停止/发布/删除）；配置摘要卡片；版本历史内嵌列表 | 发布弹窗填变更说明；启停按钮按状态切换；删除确认 | 各操作按钮按权限显示 |
| 版本管理（`/agents/:id/versions`） | 版本列表：版本号、变更说明、发布人、发布时间、当前版本标记、操作（查看配置/回滚） | 回滚二次确认；回滚后刷新详情与列表 | 回滚需 `agent:rollback`；查看需 `agent:list` |
| 测试/监控（`/agents/:id/test`、`/agents/:id/monitor`） | 测试：输入区 + 回复结果区；监控：调用趋势、成功率、延迟等指标卡片与图表占位 | 加载失败重试；无数据空态 | 进入需 `agent:list` |
| 空态/错误态 | 列表空态引导新建；错误重试 | — | 无权限隐藏引导按钮 |

## 4. 数据库设计

### 4.1 概念模型（类图）

```mermaid
classDiagram
    class Agent {
        +id
        +name
        +description
        +type
        +status
        +model_id
        +config
        +success_rate
        +call_count_7d
        +version
        +created_by
        +versions: AgentVersion[]
    }
    class AgentVersion {
        +id
        +agent_id
        +version
        +config
        +changelog
        +is_current
        +published_by
        +published_at
    }
    class LLMModel {
        +id
        +name
        +model_id
    }
    Agent "1" --> "*" AgentVersion : 拥有版本
    LLMModel "0..1" --> "*" Agent : 被引用
```

### 4.2 物理模型（ER 图）

```mermaid
erDiagram
    MODELS |o--o{ AGENTS : "被引用(SET NULL)"
    MODELS {
        bigint id PK
        varchar model_id UK "模型标识"
        varchar name "显示名称"
    }
    AGENTS ||--o{ AGENT_VERSIONS : "包含"

    AGENTS {
        bigint id PK
        varchar name "200, Agent 名称"
        text description "可空"
        varchar type "50: conversation/tool/analysis/creative/workflow"
        varchar status "50, 默认 draft: active/inactive/error/draft"
        bigint model_id FK "models.id SET NULL, 可空"
        json config "可空, Agent 完整配置"
        decimal success_rate "5,2, 默认 0, 成功率 %"
        int call_count_7d "默认 0, 近7天调用次数"
        varchar version "50, 默认 v0.1, 当前版本号"
        varchar created_by "100, 可空"
        datetime created_at
        datetime updated_at
    }
    AGENT_VERSIONS {
        bigint id PK
        bigint agent_id FK "agents.id CASCADE"
        varchar version "50"
        json config "可空, 该版本配置快照"
        varchar changelog "500, 可空"
        boolean is_current "默认 false"
        varchar published_by "100, 可空"
        datetime published_at "可空"
        datetime created_at
        datetime updated_at
    }
```

### 4.3 数据字典

| 表.字段 | 类型 | 约束/默认 | 说明 |
|---------|------|----------|------|
| `agents.name` | Varchar(200) | 必填 | Agent 名称 |
| `agents.description` | Text | 可空 | 描述 |
| `agents.type` | Varchar(50) | 必填 | `conversation/tool/analysis/creative/workflow` |
| `agents.status` | Varchar(50) | 默认 `draft` | `active/inactive/error/draft` |
| `agents.model_id` | BigInt | FK → `models.id`，`SET NULL`，可空 | 关联模型 |
| `agents.config` | JSON | 可空 | 模型参数、系统提示词、RAG、工具、高级设置 |
| `agents.success_rate` | Numeric(5,2) | 默认 0 | 成功率 % |
| `agents.call_count_7d` | Integer | 默认 0 | 近 7 天调用次数 |
| `agents.version` | Varchar(50) | 默认 `v0.1` | 当前版本号 |
| `agents.created_by` | Varchar(100) | 可空 | 创建者 |
| `agent_versions.agent_id` | BigInt | FK → `agents.id`，CASCADE | 所属 Agent |
| `agent_versions.version` | Varchar(50) | 必填 | 版本号 |
| `agent_versions.config` | JSON | 可空 | 配置快照 |
| `agent_versions.changelog` | Varchar(500) | 可空 | 变更说明 |
| `agent_versions.is_current` | Boolean | 默认 false | 当前版本 |
| `agent_versions.published_by` | Varchar(100) | 可空 | 发布者 |
| `agent_versions.published_at` | DateTime | 可空 | 发布时间 |

### 4.4 `config` JSON 结构约定（与后端 `AgentConfigSchema` 一致）

| 顶层键 | 主要子字段（沿用现有 `AgentConfigSchema` 注释字段名） |
|--------|------------------------------------------------------|
| `model` | `modelId`、`temperature`、`maxTokens`、`topP` 等 |
| `prompt` | `systemPrompt`、`promptTemplateId` |
| `rag` | `enabled`、`knowledgeBaseIds` 等检索配置 |
| `tools` | `enabled`、`toolIds` |
| `advanced` | `welcomeMessage`、`suggestedQuestions` 等高级项 |

> 存储为嵌套 JSON 对象；前端提交与回填都按该嵌套结构序列化，不再发送平铺字段（如 `system_prompt`、`max_tokens`）。

## 5. 接口与权限码

| 方法 | 路径 | 权限码 | 说明 |
|------|------|--------|------|
| GET | `/api/v1/agents` | `agent:list` | Agent 分页列表 |
| GET | `/api/v1/agents/{agent_id}` | `agent:list` | Agent 详情 |
| GET | `/api/v1/agents/{agent_id}/versions` | `agent:list` | 版本列表 |
| POST | `/api/v1/agents` | `agent:create` | 创建 Agent |
| PUT | `/api/v1/agents/{agent_id}` | `agent:update` | 更新 Agent |
| DELETE | `/api/v1/agents/{agent_id}` | `agent:delete` | 删除 Agent |
| POST | `/api/v1/agents/{agent_id}/start` | `agent:start` | 启动 Agent |
| POST | `/api/v1/agents/{agent_id}/stop` | `agent:stop` | 停止 Agent |
| POST | `/api/v1/agents/{agent_id}/publish` | `agent:publish` | 发布版本（请求体 `{ "changelog": string }`） |
| POST | `/api/v1/agents/{agent_id}/rollback` | `agent:rollback` | 回滚版本（请求体 `{ "version_id": int }`，沿用后端 `RollbackRequest`） |

## 6. 实施任务

### Task 1: 接口权限保护

**Files:**
- Modify: `src/modules/agent/api.py`
- Test: `test/test_agent.py`
**Interfaces:**
- Consumes: `require_permission`
- Produces: 第 5 节 10 个接口的权限依赖

- [ ] **Step 1:** 列表/详情/版本挂 `agent:list`；创建 `agent:create`；更新 `agent:update`；删除 `agent:delete`；启动 `agent:start`；停止 `agent:stop`；发布 `agent:publish`；回滚 `agent:rollback`。
- [ ] **Step 2:** 核对拥有 `agent:*` 通配权限的角色可访问全部 10 个接口，访问其他模块返回 403。
- [ ] **Step 3:** 运行 `pytest` 无回归。

### Task 2: 状态机与版本语义校验

**Files:**
- Modify: `src/modules/agent/service.py`、`schema.py`
- Modify: `init_data.py`（`AGENT_DEFS` 配置改为嵌套结构）
- Modify: `app/src/pages/agent/Create.tsx`（嵌套 config 提交/回填、类型枚举）、`app/src/services/api/agent.ts`、`app/src/services/mock/agent.ts`（回滚请求体 `version_id`）、`app/src/pages/agent/Versions.tsx`（传入 `versionId`）
- Test: `test/test_agent.py`

**Interfaces:**
- Consumes: 现有启停/发布/回滚实现、`Agent` 与 `AgentVersion` 模型
- Produces: 状态流转校验、版本快照与唯一当前版本、回滚恢复

- [ ] **Step 1:** 校验启停状态流转，非法状态操作返回可读业务错误。
- [ ] **Step 2:** 核对发布流程：生成配置快照、旧版本 `is_current` 置 false、主表 `version` 更新。
- [ ] **Step 3:** 核对回滚流程：请求体为 `{ version_id: int }`；目标版本 `is_current=true`，主表 `config` 与 `version` 恢复，历史版本保留。
- [ ] **Step 4:** 校验 `model_id` 存在性（允许为空）。
- [ ] **Step 5:** 对齐配置结构（**待需求方确认的扩展项**）：固定采用后端 `AgentConfigSchema` 的嵌套结构（`model/prompt/rag/tools/advanced`），改造前端 `pages/agent/Create.tsx` 按嵌套结构提交与回填；处理存量平铺配置——将 `init_data.py` 的 `AGENT_DEFS` 配置改为嵌套结构，服务层读取 `agents.config` / `agent_versions.config` 时对旧平铺字段做归一化映射：`system_prompt → prompt.systemPrompt`、`temperature/max_tokens → model.temperature/model.maxTokens`；种子中 `knowledge_base` 为名称字符串（如"产品帮助中心"），归一时按名称查找知识库 ID 写入 `rag.knowledgeBaseIds`，找不到则置 `rag.enabled=false`、`knowledgeBaseIds=[]`；补充创建/更新后回读不丢失及存量平铺配置读取与回滚测试。
- [ ] **Step 6:** 统一回滚契约：前端 `services/api/agent.ts` 的 `rollbackAgent(id, versionId: number)` 发送 `{ version_id }`，`Versions.tsx` 传入 `versionId`，Mock 服务同步改为按 `version_id` 查找版本。
- [ ] **Step 7:** 统一 Agent 类型枚举为 `conversation/tool/analysis/creative/workflow`（修正前端 `Create.tsx` 默认值与选项），后端创建/更新校验非法 `type`；支持 `model_id` 显式置空解绑；无模型时启动接口与前端 `Test.tsx`/详情页展示可读提示（无独立测试接口）。沿用既有错误码：45001 Agent 不存在、45002 已在运行、45003 已停止、45004 版本不存在。
- [ ] **Step 8:** 补充状态流转、发布、回滚、删除级联、存量配置测试。

### Task 3: 前端页面与权限

**Files:**
- Modify: `app/src/pages/agent/List.tsx`、`Create.tsx`、`Detail.tsx`、`Versions.tsx`、`Test.tsx`、`Monitor.tsx`（按钮权限与无模型提示；嵌套 config 与回滚契约改动已在 Task 2 完成，本任务不重复修改）

> 菜单权限框架由 `rbac-plan.md` Task 8 统一实现，本模块不修改 `DashboardLayout.tsx`。

**Interfaces:**
- Consumes: `useAuth()`、`hasPermission`、Agent 服务方法
- Produces: 第 3 节页面与第 2.2 节路由权限

- [ ] **Step 1:** 列表页按权限隐藏新建/编辑/删除/启动/停止按钮。
- [ ] **Step 2:** 详情页操作按钮按权限与状态显示；发布弹窗填写变更说明；（待确认扩展，获批后执行）修正 `Detail.tsx` 成功率展示为百分数直接展示（去掉 `* 100`）。
- [ ] **Step 3:** 版本页回滚按钮需 `agent:rollback` 并二次确认。
- [ ] **Step 4:** 对照验证路由守卫按第 2.2 节配置：`/agents/create` 只校验 `agent:create`、`/agents/:id/edit` 只校验 `agent:update`（守卫框架由 `rbac-plan.md` Task 8 主责实现，本模块不修改 `App.tsx`）。
- [ ] **Step 5:** 执行 `npm.cmd run build` 与 `npm.cmd run lint` 通过。

### Task 4: 静态原型对照核对（只读）

**Files:**
- Read: `docs/ui/v2_agents.html`

> 原型文件的修改由 `ui-prototype-plan.md` Task 3 主责执行；本任务只做对照核对并反馈差异。

- [ ] **Step 1:** 对照 `ui-prototype-plan.md` Task 3 核对版本发布/回滚弹窗、状态流转与权限隐藏态是否已覆盖；发现差异记录给 `ui-prototype-plan.md` 执行者，不直接修改原型文件。
- [ ] **Step 2:** 浏览器打开原型核对。

## 7. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| AG1（V2 必做） | 接口权限 | 10 个接口按第 5 节校验；`agent:*` 通配放行全部；未授权资源 403 |
| AG2（待确认扩展） | 状态流转 | 启动/停止按状态合法执行，非法操作返回业务错误 |
| AG3（待确认扩展） | 发布版本 | 发布生成快照，仅一条 `is_current=true`，主表版本更新 |
| AG4（V2 契约修复） | 回滚 | 前端发送 `{ version_id }`；回滚后主表配置与版本与目标版本一致，历史版本保留 |
| AG5（待确认扩展） | 模型解绑 | 模型删除后 Agent 可正常查看；编辑 Agent 显式清空模型后详情显示"未绑定模型"，启动时提示无模型；启动接口与前端测试页/详情页在无模型时返回明确提示 |
| AG6（V2 必做） | 前端权限 | 菜单、路由（按路由自身权限码）、按钮按第 2.2 节与第 3 节控制 |
| AG7（待确认扩展） | 配置不丢失 | 按统一嵌套结构创建/更新 Agent 后回读 `config` 字段完整，无字段丢失；存量平铺配置读取与版本回滚归一化为嵌套结构 |

## 8. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| 配置 JSON 结构演进无版本 | 旧版本快照回滚后字段缺失 | 服务层读取 `config` 时对缺失字段给默认值 |
| 发布版本号规则不统一 | 版本展示/回滚混乱 | 沿用现有语义化版本规则，统一在 service 层生成 |
| 启动/停止依赖外部运行环境 | 实际运行状态不可控 | 以前端/后端状态字段流转为准，失败写 `error` 并返回消息 |
| 监控/测试页面后端能力有限 | 指标无数据 | 展示空态或已有统计字段，不阻塞权限模块验收 |
