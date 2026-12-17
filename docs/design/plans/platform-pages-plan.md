# 平台页面（工作台/对话日志/数据统计/系统扩展页）实施计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 明确工作台、对话日志、数据统计及系统管理扩展页（API Key/审计/告警/设置）和个人页的页面设计、数据边界与 V2 权限策略：**仅需登录，不分配权限码**。

**Architecture:** 这些页面位于前端 `app/src/pages/` 与 `app/src/App.tsx`，当前后端无对应业务模块，页面使用前端服务层 Mock 数据或静态占位；V2 不新增后端表与接口，仅确保受登录保护且不被权限码拦截；原型对应 `docs/ui/v1_dashboard.html`、`v7_conversations.html`、`v8_analytics.html`、`v9_system.html` 的非 RBAC 部分。

**Tech Stack:** React 19 + TypeScript + Tailwind CSS v4 + Shadcn UI；前端 Mock 服务层；静态原型 HTML/CSS/JS。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第 3.2、15 节；`docs/PROJECT_SPEC.md` 第四、九节；`docs/design/plans/rbac-plan.md`。

## Global Constraints

- 仅 PC 端，不做移动端与小程序。
- 所有页面本身仅要求登录（`AuthGuard` 保护），V2 不分配权限码；页面内普通操作不做按钮级权限判断。**按 PRD 第 15 节，工作台本身对已登录用户始终可见、无权限码要求。**
- **待需求方确认的建议项（不默认实施）**：建议工作台"新建 Agent / 新建知识库"快捷入口按目标页权限码 `agent:create` / `knowledge:create` 控制（无权限隐藏）。该建议超出 PRD 原文范围，需需求方确认并修订 PRD 第 15 节/AC10 后方可实施；未确认时仅做登录控制，不隐藏快捷入口。
- V2 不新增后端模块、接口与数据表；不改变现有页面路由与路径。
- 本计划书只写设计，不写实现代码。

## Review Focus

- **不误挂权限校验**：这些页面的路由和菜单在 V2 中不得要求任何权限码，否则只读/新创建账号可能无法回到工作台。
- **无后端模块时的数据来源**：Mock 模式可正常展示；真实模式下若接口不存在需优雅降级为空态/错误提示，不能白屏。
- **默认落地页与无权限路由**：登录成功后默认进入工作台 `/`，工作台必须对所有已登录用户可用；直接访问无权限路由统一展示"无权限访问"提示页（不自动重定向），提示页提供"返回工作台"按钮。
- **侧边栏系统管理父级**：API Key/审计/告警/设置仅需登录；只要用户已登录，这些菜单可见；父级"系统管理"在至少一个子菜单可见时显示（实际上对已登录用户始终可见）。
- **数据统计与对话日志原型**：原型内容为演示静态数据，实现页面需与原型布局一致但标注数据来源为 Mock。

---

## 1. 模块边界

| 范围内 | 范围外 |
|--------|--------|
| 工作台 `/`：概览统计、趋势、Agent 排行、告警 | 真实统计聚合后端（V2 不做） |
| 对话日志 `/conversations`、`/conversations/:id` | 真实对话存储、链路追踪后端（V2 不做） |
| 数据统计 `/analytics`、`/analytics/costs`、`/analytics/evaluation` | 费用计算与效果评估后端（V2 不做） |
| 系统扩展页 `/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` | 对应后端模块与权限码（V2 不做）；v9 仅概览样式基线，子页原型需新建 |
| 个人页 `/profile`、`/settings` | 个人信息修改接口（按现有能力） |
| 登录保护与菜单可见性 | 任何权限码校验 |

## 2. 架构设计

### 2.1 路由清单（均仅需登录）

| 路由 | 页面组件 | 数据来源 |
|------|---------|---------|
| `/` | `Dashboard` | `services/dashboard.ts`（Mock/占位） |
| `/profile` | `Profile` | 登录用户信息（Context） |
| `/settings` | `Settings` | 本地状态/Mock |
| `/conversations`、`/conversations/:id` | `ConversationList`、`ConversationDetail` | `services/conversation.ts`（Mock） |
| `/analytics`、`/analytics/costs`、`/analytics/evaluation` | `AnalyticsUsage`、`AnalyticsCosts`、`AnalyticsEvaluation` | `services/analytics.ts`（Mock） |
| `/system/api-keys` | `SystemApiKeys` | `services/system.ts`（Mock） |
| `/system/audit` | `SystemAudit` | `services/system.ts`（Mock） |
| `/system/alerts` | `SystemAlerts` | `services/system.ts`（Mock） |
| `/system/settings` | `SystemSettings` | `services/system.ts`（Mock） |

### 2.2 菜单显示规则

- 工作台、对话日志、数据统计、个人页：仅需登录，始终显示。
- 系统管理 → API Key/审计/告警/设置：仅需登录，始终显示。
- 系统管理父级：至少一个子菜单可见时显示。

## 3. UI 页面设计（静态原型 HTML + CSS + JavaScript）

原型基线：`docs/ui/v1_dashboard.html`（工作台列表/概览）、`v7_conversations.html`（对话列表）、`v8_analytics.html`（数据统计概览）、`v9_system.html`（系统管理概览页）。现状：这些文件仅覆盖列表/概览层级，对话详情、费用分析/效果评估子页、API Key/审计/告警/设置子页原型尚未创建，需在 `ui-prototype-plan.md` Task 3 中补齐。设计 token 见 `ui-prototype-plan.md` 第 1.1 节。

| 页面 | 布局要点 | 交互/状态 | 权限 |
|------|---------|----------|------|
| 工作台 `/` | 顶部欢迎语 + 快捷操作（新建 Agent、新建知识库；**是否按权限控制为待确认建议项**）；统计卡片（Agent 总数、对话数、Token 用量、费用）；趋势图占位；Agent 调用排行表；最近告警列表 | 数据加载 loading/空态/失败重试；若需求方确认建议项，则快捷入口无目标权限时隐藏（新建 Agent 需 `agent:create`，新建知识库需 `knowledge:create`），否则仅按登录控制 | 仅需登录 |
| 对话日志列表 `/conversations` | 搜索 + 筛选（Agent、时间、满意度）；表格列：对话 ID、Agent、轮次、总 Token、费用、满意度、时间；分页 | 点击行进入详情；空态提示 | 仅需登录 |
| 对话详情 `/conversations/:id` | 左侧对话轮次（用户/助手气泡）、右侧链路追踪（步骤时间线、Token 统计） | 选择轮次查看 trace；返回列表 | 仅需登录 |
| 数据统计 `/analytics` | 顶部时间范围切换；用量趋势、模型分布、Top Agent；子导航切换到费用分析/效果评估 | 时间切换刷新示意；图表占位/空态 | 仅需登录 |
| 费用分析 `/analytics/costs` | 费用总览卡片、按模型/Agent 费用表格 | 筛选与分页示意 | 仅需登录 |
| 效果评估 `/analytics/evaluation` | 满意度分布、评估指标卡片、问题对话列表 | 空态/加载态 | 仅需登录 |
| API Key `/system/api-keys` | 列表：名称、Key（脱敏）、状态、限流、调用次数、操作 | V2 静态/Mock 展示，操作按钮按原型演示 | 仅需登录 |
| 审计日志 `/system/audit` | 表格：时间、用户、动作、模块、对象、IP、详情 | 搜索/分页 | 仅需登录 |
| 告警配置 `/system/alerts` | 告警规则卡片/表格：名称、指标条件、阈值、时长、状态 | V2 静态/Mock 展示 | 仅需登录 |
| 系统设置 `/system/settings` | 表单：系统名称、默认模型、默认温度、SMTP 等 | V2 静态/Mock 展示 | 仅需登录 |
| 个人中心 `/profile` | 当前用户信息：用户名、邮箱、角色、权限数量（只读展示） | 从 `/users/me` 展示 | 仅需登录 |
| 个人设置 `/settings` | 偏好设置占位表单 | 本地保存示意 | 仅需登录 |

## 4. 数据库设计

### 4.1 概念模型（类图）

V2 这些页面**不新增数据表**；仅依赖 RBAC 的 `users`、`roles`、`permissions` 读取当前用户信息。

```mermaid
classDiagram
    class User {
        +id
        +username
        +email
        +is_superuser
    }
    class DashboardData {
        <<前端 Mock 数据>>
    }
    class Conversation {
        <<前端 Mock 数据>>
    }
    class AnalyticsData {
        <<前端 Mock 数据>>
    }
    User ..> DashboardData : 展示
    User ..> Conversation : 展示
    User ..> AnalyticsData : 展示
```

### 4.2 物理模型（ER 图）

```mermaid
erDiagram
    USERS {
        bigint id PK
        varchar username UK
        varchar email UK
        boolean is_active
        boolean is_superuser
        datetime last_login
    }
```

> 说明：对话日志、数据统计、系统扩展页的后续版本（V3+）再行设计表结构；V2 明确不做持久化表。

## 5. 接口与权限

| 页面/路由 | 依赖接口 | 权限要求 |
|-----------|---------|---------|
| `/`、`/profile`、`/settings` | `GET /api/v1/users/me` | 仅需登录 |
| `/conversations/**` | 无后端接口（Mock） | 仅需登录 |
| `/analytics/**` | 无后端接口（Mock） | 仅需登录 |
| `/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` | 无后端接口（Mock） | 仅需登录 |

## 6. 实施任务

### Task 1: 路由权限策略确认

**Files:**
- Read: `app/src/App.tsx`（路由守卫由 `rbac-plan.md` Task 8 主责维护，本任务只核对这些路由仅包登录守卫）

**Interfaces:**
- Consumes: `AuthGuard`、`PermissionRoute`（rbac-plan Task 8）
- Produces: 仅需登录路由清单

- [ ] **Step 1:** 核对第 2.1 节全部路由在 `App.tsx` 中只受登录守卫保护，不要求权限码。
- [ ] **Step 2:** 确认无权限路由统一展示"无权限访问"提示页（不自动重定向），提示页"返回工作台"按钮跳转 `/`；工作台对所有已登录用户可访问。
- [ ] **Step 3:** 确认侧边栏对应菜单项仅按登录态显示。

### Task 2: 数据降级与状态处理

**Files:**
- Modify: `app/src/pages/Dashboard.tsx`、`app/src/pages/Profile.tsx`、`app/src/pages/Settings.tsx`（个人设置页）、`app/src/pages/conversation/*`、`app/src/pages/analytics/*`、`app/src/pages/system/ApiKeys.tsx`、`app/src/pages/system/Audit.tsx`、`app/src/pages/system/Alerts.tsx`、`app/src/pages/system/Settings.tsx`（系统设置页）

**Interfaces:**
- Consumes: 各页面现有服务层（Mock/静态数据）；`useAuth()` 的 `hasPermission`
- Produces: 加载态、空态、错误重试；真实模式下接口缺失时不白屏；工作台快捷入口

- [ ] **Step 1:** 核对各页面加载中、空数据、加载失败重试三种状态。
- [ ] **Step 2:** 真实模式无后端接口时展示占位/空态提示，捕获异常不崩溃。
- [ ] **Step 3:** 在 `Dashboard.tsx` 新增"新建 Agent"（跳转 `/agents/create`）与"新建知识库"（跳转 `/knowledge/create`）快捷入口，以及按目标页权限隐藏入口，两者整体为**待需求方确认的建议项**——确认后实施（新增入口并按 `agent:create`/`knowledge:create` 隐藏）；未确认前不新增入口、不改变现有工作台。
- [ ] **Step 4:** 执行 `npm.cmd run build` 与 `npm.cmd run lint` 通过。

### Task 3: 静态原型对照核对（只读）

**Files:**
- Read: `docs/ui/v1_dashboard.html`、`v7_conversations.html`、`v8_analytics.html`、`v9_system.html`

> 原型文件的修改由 `ui-prototype-plan.md` Task 3 主责执行；本任务只做对照核对并反馈差异。

- [ ] **Step 1:** 对照第 3 节核对原型页面覆盖与布局一致性；对话详情、费用分析、效果评估、API Key/审计/告警/设置子页等差异记录给 `ui-prototype-plan.md` 执行者，不直接修改原型文件。
- [ ] **Step 2:** 确认原型中系统扩展页不出现权限码相关文案（与 V2 策略一致）；工作台快捷入口按目标页权限显示/隐藏的说明与原型一致。

## 7. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| PF1 | 仅需登录 | 任意已登录用户（无任何权限码）可访问第 2.1 节全部路由 |
| PF2 | 菜单可见 | 工作台、对话日志、数据统计、系统扩展页菜单对已登录用户可见 |
| PF3 | 无后端降级 | 真实模式下 Mock 页面无数据/接口错误时展示空态或错误提示，不白屏 |
| PF4 | 无权限提示 | 无权限路由展示"无权限访问"提示页，点击"返回工作台"可回到 `/` 且工作台正常展示 |
| PF5 | 无表变更 | V2 不新增后台数据表与接口 |
| PF6 | 工作台快捷入口（待确认建议项） | 若需求方确认：有 `agent:create` 显示"新建 Agent"、无则隐藏，有 `knowledge:create` 显示"新建知识库"、无则隐藏；未确认时按 PRD 仅做登录控制 |

## 8. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| 误把这些页面纳入权限码控制 | 普通用户登录后无法进入工作台 | 计划明确仅需登录；路由守卫只包 `AuthGuard` |
| Mock 页面在真实模式下空白 | 用户体验差 | 统一空态/错误提示组件与降级逻辑 |
| 后续 V3 加后端模块时需补权限码 | 需再次改动菜单与路由 | 届时按 RBAC 流程新增权限码并更新本计划 |
