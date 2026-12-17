# Prompt 管理模块实施计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成 Prompt 工程化管理模块的设计与实施计划：Prompt 模板 CRUD、变量定义、版本发布与回滚、前端页面与权限控制。

**Architecture:** 后端 `src/modules/prompt/` 五件套，数据落 `prompts` 与 `prompt_versions` 两表；当前内容存 `prompts.content`/`variables`/`version`/`status`，发布生成 `prompt_versions` 快照并置 `is_current`，回滚将指定版本内容恢复到主表；前端页面 `/prompts`、`/prompts/create`、`/prompts/:id/edit`、`/prompts/:id/versions`（`app/src/pages/prompt/`），V2 补 `prompt:*` 权限并控制菜单、路由、按钮。

**Tech Stack:** FastAPI + SQLAlchemy 2.0 异步 ORM + Pydantic v2；前端 React 19 + TypeScript + Tailwind + Shadcn UI。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第 7.2、8.3、15 节；`docs/PROJECT_SPEC.md` 第五节、第九节；`docs/design/plans/rbac-plan.md`。

## Global Constraints

- 前后端分离、PC 端；不做移动端与小程序。
- 统一响应 `{ code, message, data }`；分页 `{ items, total, page, page_size }`。
- V2 不改 `prompts`、`prompt_versions` 表结构；接口路径与字段保持兼容。
- 所有接口需登录并按第 5 节声明权限码。
- 本计划书只写设计，不写实现代码。

### 范围层级标注（与 `architecture-plan.md` 第 8 节三层范围一致）

| 层级 | 含义 | 本模块对应任务/验收项 |
|------|------|----------------------|
| **V2 必做** | PRD V2 明确要求的 RBAC 内容 | Task 1（权限依赖），Task 3 权限按钮，PR1、PR5 |
| **V2 契约修复** | 不修复会导致 V2 验收无法通过的契约对齐 | PR2、PR3（发布/回滚请求体与状态对齐，回滚 `version_id`） |
| **待确认扩展** | 超出 RBAC 范围，需需求方确认后才纳入本次交付；未确认可拆到后续批次 | Task 2 Step 4/5 变量校验 42003、PR4（删除级联依赖外键）、PR6 |

> 未获需求方确认的“待确认扩展”项不得默认作为 V2 验收依据；确认后同步写入 PRD 变更记录再实施。

## Review Focus

- **版本快照不可变**：每次发布应新增 `prompt_versions` 记录并保存当时 `content`，不能只引用主表；同一 Prompt 只能有一条 `is_current=true`。
- **回滚语义**：回滚请求体以后端现有契约为准 `{ "version_id": int }`（`RollbackRequest.version_id`）；现有前端 `services/api/prompt.ts` 发送 `{ version }`，而 `Versions.tsx` 已持有 `versionId`，必须同步改为发送 `version_id`（含 Mock 服务与页面调用）。回滚后 `prompts` 主表的 `content`、`version` 更新为该版本，`status` 固定置为 `published`（`prompt_versions` 无 `status` 字段）；回滚不得删除历史版本。
- **版本快照范围**：`prompt_versions` 仅保存 `content` 快照（无 `variables` 列），V2 不改表，发布快照只覆盖正文，回滚不回退 `variables` 变量定义；编辑变量定义只修改主表 `prompts.variables`。
- **变量定义合法性**：`variables` 为 JSON 数组，每项含 `name`、`type`（string/number/boolean/text）、`description`、`default_value`（string 或 null，沿用现有 `PromptVariableSchema` 与前端 `api/prompt.ts` 字段命名）、`required`；模板中引用的变量名与定义建议一致但不强制。
- **删除 Prompt**：级联删除其所有版本（`prompt_versions.prompt_id` CASCADE），前端需二次确认。现有 `PromptService.delete_prompt` 通过 `BaseRepository.delete_by_id` 批量删除，需启用 SQLite 外键约束由数据库级联删除版本；同时在 `src/modules/prompt/model.py` 为 `Prompt.versions` 增加 `cascade="all, delete-orphan"` 覆盖 ORM 对象删除路径，或在 Service 显式先删除版本（详见 `database-plan.md` Task 2）。
- **长正文渲染**：Prompt 正文可能很长，详情/版本查看需支持等宽字体换行与滚动，不撑破布局。

---

## 1. 模块边界

| 范围内 | 范围外 |
|--------|--------|
| Prompt 创建、分页列表、详情、更新、删除 | Prompt 在线调试/模型评测（数据统计模块） |
| 变量定义管理与预览 | 用户对 Prompt 的收藏/分享 |
| 发布新版本、版本列表、回滚版本 | Agent 对 Prompt 的绑定配置（见 `agent-plan.md`） |
| `/prompts/**` 页面与权限控制 | — |

## 2. 架构设计

### 2.1 调用链路

```
/prompts 页面（React）
  → services/prompt.ts（实际实现文件 `services/api/prompt.ts` 与 `services/mock/prompt.ts`；方法 getPrompts / getPrompt / createPrompt / updatePrompt / deletePrompt / publishPrompt / getPromptVersions / rollbackPrompt）
  → ApiClient（Bearer token）
  → /api/v1/prompts/**（src/modules/prompt/api.py）
  → require_permission("prompt:xxx")
  → PromptService → PromptRepository → prompts / prompt_versions
```

### 2.2 前端路由与权限

| 路由 | 所需权限 | 页面 |
|------|---------|------|
| `/prompts`、`/prompts/:id/versions` | `prompt:list` | Prompt 列表、版本历史 |
| `/prompts/create` | `prompt:create` | 创建 Prompt |
| `/prompts/:id/edit` | `prompt:update` | 编辑 Prompt |

- 侧边栏"Prompt 管理"：`prompt:list`。
- 列表/详情按钮：新建 `prompt:create`、编辑 `prompt:update`、删除 `prompt:delete`、发布 `prompt:publish`、回滚 `prompt:rollback`。

## 3. UI 页面设计（静态原型 HTML + CSS + JavaScript）

原型基线：`docs/ui/v4_prompts.html`；设计 token 见 `ui-prototype-plan.md` 第 1.1 节。

| 页面/状态 | 布局要点 | 交互与校验 | 权限态 |
|----------|---------|-----------|--------|
| Prompt 列表（`/prompts`） | 顶部搜索 + 分类筛选 + "新建 Prompt"；表格列：名称、分类标签、标签数组、当前版本、状态（已发布绿/草稿黄）、操作（编辑/版本/发布/删除）；分页 | 搜索防抖；删除二次确认；发布前可填变更说明 | 无 `prompt:create` 隐藏新建；无 `prompt:update` 隐藏编辑；无 `prompt:delete` 隐藏删除；无 `prompt:publish` 隐藏发布；无 `prompt:list` 不可进入 |
| 创建/编辑（`/prompts/create`、`/prompts/:id/edit`） | 左右或上下栏：基本信息（名称、描述、分类、标签）、变量定义列表（可增删行：变量名、类型、说明、默认值、是否必填）、正文编辑器（等宽字体文本域）、右侧预览（变量占位替换预览） | 失焦校验名称必填、变量名格式；保存成功跳列表/详情；编辑时回填内容与变量 | 进入需 `prompt:create` / `prompt:update` |
| 版本历史（`/prompts/:id/versions`） | 左侧版本时间线（版本号、变更说明、发布人、发布时间、当前版本标记）；右侧查看所选版本内容（只读）；"回滚到此版本"按钮 | 点击版本切换内容；回滚二次确认，成功后刷新并提示 | 查看需 `prompt:list`；回滚按钮需 `prompt:rollback` |
| 发布弹窗 | 变更说明输入（选填，默认空字符串，沿用 `PublishRequest.changelog`） | 确认后生成新版本并更新主表状态为 `published` | 需 `prompt:publish` |
| 空态/错误态 | 列表空态引导新建；加载失败重试；版本为空提示尚未发布 | — | 无权限隐藏引导按钮 |

## 4. 数据库设计

### 4.1 概念模型（类图）

```mermaid
classDiagram
    class Prompt {
        +id
        +name
        +description
        +category
        +tags
        +content
        +variables
        +version
        +status
        +created_by
        +versions: PromptVersion[]
    }
    class PromptVersion {
        +id
        +prompt_id
        +version
        +content
        +changelog
        +is_current
        +published_by
        +published_at
    }
    Prompt "1" --> "*" PromptVersion : 拥有版本
```

### 4.2 物理模型（ER 图）

```mermaid
erDiagram
    PROMPTS ||--o{ PROMPT_VERSIONS : "包含"

    PROMPTS {
        bigint id PK
        varchar name "200"
        varchar description "500, 可空"
        varchar category "50, 默认 general"
        json tags "可空, 字符串数组"
        text content "Prompt 正文"
        json variables "可空, PromptVariable 数组"
        varchar version "50, 默认 v0.1"
        varchar status "50, 默认 draft: draft/published"
        varchar created_by "100, 可空"
        datetime created_at
        datetime updated_at
    }
    PROMPT_VERSIONS {
        bigint id PK
        bigint prompt_id FK "prompts.id CASCADE"
        varchar version "50"
        text content "该版本内容快照"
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
| `prompts.name` | Varchar(200) | 必填 | 名称 |
| `prompts.description` | Varchar(500) | 可空 | 描述 |
| `prompts.category` | Varchar(50) | 默认 `general` | 分类 |
| `prompts.tags` | JSON | 可空 | 字符串数组 |
| `prompts.content` | Text | 必填 | 正文内容 |
| `prompts.variables` | JSON | 可空 | 变量定义数组 |
| `prompts.version` | Varchar(50) | 默认 `v0.1` | 当前版本号 |
| `prompts.status` | Varchar(50) | 默认 `draft` | `draft/published` |
| `prompts.created_by` | Varchar(100) | 可空 | 创建者 |
| `prompt_versions.prompt_id` | BigInt | FK → `prompts.id`，CASCADE | 所属 Prompt |
| `prompt_versions.version` | Varchar(50) | 必填 | 版本号 |
| `prompt_versions.content` | Text | 必填 | 版本内容快照 |
| `prompt_versions.changelog` | Varchar(500) | 可空 | 变更说明 |
| `prompt_versions.is_current` | Boolean | 默认 `false` | 是否当前版本 |
| `prompt_versions.published_by` | Varchar(100) | 可空 | 发布者 |
| `prompt_versions.published_at` | DateTime | 可空 | 发布时间 |

### 4.4 变量 JSON 结构

| 属性 | 类型 | 说明 |
|------|------|------|
| `name` | string | 变量名 |
| `type` | string | `string/number/boolean/text` |
| `description` | string | 说明 |
| `default_value` | string / null | 默认值（与现有后端 `PromptVariableSchema` 字段一致） |
| `required` | boolean | 是否必填 |

## 5. 接口与权限码

| 方法 | 路径 | 权限码 | 说明 |
|------|------|--------|------|
| GET | `/api/v1/prompts` | `prompt:list` | Prompt 分页列表 |
| GET | `/api/v1/prompts/{prompt_id}` | `prompt:list` | Prompt 详情 |
| GET | `/api/v1/prompts/{prompt_id}/versions` | `prompt:list` | 版本列表 |
| POST | `/api/v1/prompts` | `prompt:create` | 创建 Prompt |
| PUT | `/api/v1/prompts/{prompt_id}` | `prompt:update` | 更新 Prompt |
| DELETE | `/api/v1/prompts/{prompt_id}` | `prompt:delete` | 删除 Prompt |
| POST | `/api/v1/prompts/{prompt_id}/publish` | `prompt:publish` | 发布新版本（请求体 `{ "changelog": string }`） |
| POST | `/api/v1/prompts/{prompt_id}/rollback` | `prompt:rollback` | 回滚版本（请求体 `{ "version_id": int }`，沿用后端 `RollbackRequest`） |

## 6. 实施任务

### Task 1: 接口权限保护

**Files:**
- Modify: `src/modules/prompt/api.py`
- Test: `test/test_prompt.py`
**Interfaces:**
- Consumes: `require_permission`
- Produces: 第 5 节 8 个接口的权限依赖

- [ ] **Step 1:** 列表/详情/版本挂 `prompt:list`；创建挂 `prompt:create`；更新挂 `prompt:update`；删除挂 `prompt:delete`；发布挂 `prompt:publish`；回滚挂 `prompt:rollback`。
- [ ] **Step 2:** 核对未登录 401、已登录无权限 403。
- [ ] **Step 3:** 运行 `pytest` 无回归。

### Task 2: 版本语义校验

**Files:**
- Modify: `src/modules/prompt/service.py`、`src/modules/prompt/schema.py`
- Test: `test/test_prompt.py`
- Read: `src/modules/prompt/model.py`（`Prompt.versions` 的 cascade 配置由 `database-plan.md` Task 2 主责修改，本模块只验证删除路径）
- Modify: `app/src/services/api/prompt.ts`、`app/src/services/mock/prompt.ts`、`app/src/pages/prompt/Versions.tsx`（本任务仅改回滚请求体为 `version_id`；页面按钮与权限展示改动归属 Task 3，避免并行冲突）

**Interfaces:**
- Consumes: 现有发布/回滚实现与 `PromptVersion` 模型
- Produces: 发布唯一当前版本、回滚恢复主表字段、变量结构校验

- [ ] **Step 1:** 核对发布流程：新增版本快照、旧版本 `is_current` 置 false、主表 `version` 与 `status` 更新。
- [ ] **Step 2:** 补齐/修改并测试回滚流程（当前 service 未设置主表 `status`）：请求体为 `{ version_id: int }`；目标版本 `is_current=true` 且其他版本 `is_current` 全部置 false（保持唯一当前版本），主表 `content`/`version` 恢复为目标版本、`status` 置 `published`，历史版本不删除。
- [ ] **Step 3:** 统一回滚契约：前端 `services/api/prompt.ts` 的 `rollbackPrompt(id, versionId: number)` 发送 `{ version_id }`，`Versions.tsx` 传入 `versionId`，Mock 服务同步改为按 `version_id` 查找版本。
- [ ] **Step 4:** 校验 `variables` 每项字段与类型：`name` 非空且符合标识符格式（字母/数字/下划线，非数字开头），`type` 属于 `string/number/boolean/text`，`default_value` 为字符串或 null，`required` 为布尔；采用唯一路径：将 `PromptCreate/PromptUpdate` 的 `variables` 放宽为 `list[dict] | None`（不再依赖 `PromptVariableSchema` 结构校验），统一在 service 层校验并返回业务码 `42003`「Prompt 变量定义不合法」与可读消息（不与 `42001`/`42002` 复用），使 PR6 验收口径唯一。
- [ ] **Step 5:** 补充版本发布/回滚/删除级联测试；删除测试通过 `PromptService`/`Repository` 删除路径执行，验证 `prompt_versions` 一并删除且无 `IntegrityError`。

### Task 3: 前端页面与权限

**Files:**
- Modify: `app/src/pages/prompt/List.tsx`、`Create.tsx`、`Versions.tsx`（`services/api/prompt.ts`、`services/mock/prompt.ts` 的回滚请求体改动已在 Task 2 完成，本任务不重复修改）

> 菜单权限框架由 `rbac-plan.md` Task 8 统一实现，本模块不修改 `DashboardLayout.tsx`。

**Interfaces:**
- Consumes: `useAuth()`、`hasPermission`、Prompt 服务方法
- Produces: 第 3 节页面与第 2.2 节路由权限

- [ ] **Step 1:** 列表页按权限隐藏新建/编辑/删除/发布按钮；列表页"发布"改为先弹出变更说明弹窗（选填，默认空字符串，现有 `List.tsx` 是点击直接发布），确认后调用发布接口。
- [ ] **Step 2:** 版本页查看需 `prompt:list`，回滚按钮仅 `prompt:rollback` 显示并二次确认。
- [ ] **Step 3:** 创建/编辑页变量管理与预览按第 3 节实现。
- [ ] **Step 4:** 执行 `npm.cmd run build` 与 `npm.cmd run lint` 通过。

### Task 4: 静态原型对照核对（只读）

**Files:**
- Read: `docs/ui/v4_prompts.html`

> 原型文件的修改由 `ui-prototype-plan.md` Task 3 主责执行；本任务只做对照核对并反馈差异。

- [ ] **Step 1:** 对照 `ui-prototype-plan.md` Task 3 核对变量定义、预览区与版本回滚权限态是否已覆盖；发现差异记录给 `ui-prototype-plan.md` 执行者，不直接修改原型文件。
- [ ] **Step 2:** 浏览器打开原型核对。

## 7. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| PR1（V2 必做） | 接口权限 | 8 个接口按第 5 节校验；无权限 403、未登录 401 |
| PR2（V2 契约修复） | 版本发布 | 发布生成版本快照，仅一条 `is_current=true`，主表状态更新 |
| PR3（V2 契约修复） | 版本回滚 | 前端发送 `{ version_id }`；回滚后仅目标版本 `is_current=true`，主表内容/版本与目标版本一致、`status` 为 `published`，历史版本保留 |
| PR4（待确认扩展） | 删除级联 | 删除 Prompt 后其版本记录一并删除 |
| PR5（V2 必做） | 前端权限 | 菜单、路由、按钮按第 2.2 节与第 3 节控制 |
| PR6（待确认扩展） | 变量校验 | 非法变量结构返回可读业务错误 |

## 8. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| 版本号生成规则不统一 | 版本冲突或展示混乱 | 沿用现有语义化版本规则（`v主.次`），发布时统一递增 |
| 回滚覆盖未发布草稿内容 | 用户未保存的编辑丢失 | 回滚前二次确认提示会覆盖当前内容 |
| 变量与正文占位符不同步 | 预览异常 | 预览按已定义变量替换，未定义的占位符原样展示并在界面提示 |
