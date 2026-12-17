# 辰光Agent平台 UI 原型设计计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 以静态页面（HTML + CSS + JavaScript，无构建依赖）建立覆盖全平台页面的高保真原型，并明确 RBAC 下的菜单、路由与按钮权限表现。

**Architecture:** 原型文件存放于 `docs/ui/`，每个模块一个独立 HTML 文件，内联 CSS 与原生 JavaScript，双击即可在浏览器打开；视觉 token 取自现有原型 CSS 变量，设计原则参考 `docs/design/ui/ChenguangAgentDesign.md`；真实前端（`app/`）页面以原型为蓝本用 React + Tailwind + Shadcn 实现。

**Tech Stack:** 静态 HTML5 + CSS3（CSS 变量、Grid/Flex）+ 原生 JavaScript（ES6，无框架、无外部构建）；正式前端为 React 19 + TypeScript + Vite + Tailwind CSS v4 + Shadcn/Radix UI。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第 7.4、15 节；`docs/design/ui/ChenguangAgentDesign.md`；现有原型 `docs/ui/v1_dashboard.html` ~ `docs/ui/v9_system.html`。

## Global Constraints

- 仅面向 PC 浏览器设计，不设计移动端、平板端或微信小程序。
- 静态原型必须为纯 HTML/CSS/JavaScript 单文件，可直接本地打开，不依赖服务器与 npm 构建。
- 侧边栏固定 240px，主内容区自适应；顶部面包屑；卡片、表格、弹窗、按钮样式统一取自原型已有 CSS 变量。
- 所有页面需体现加载态、空态、错误态与操作确认弹窗。
- 权限相关原型必须覆盖：菜单隐藏、按钮隐藏、无权限页面、403 提示、登录页验证码错误提示。
- 本计划书只描述原型设计，不包含 HTML/CSS/JS 实现代码。

## Review Focus

- **设计说明与原型色值不一致**：`ChenguangAgentDesign.md` 中写有深蓝灰/暖金等色值，而 `docs/ui/*.html` 实际使用蓝色主题 CSS 变量；统一以现有原型变量为准，避免实现阶段两套视觉。
- **仅 `provider:list` 的模型管理入口**：用户只有 `provider:list` 时点击"模型管理"应直达 `/models/providers`，原型需展示该分支。
- **无权限路由**：直接访问无权限 URL 时不能先闪烁渲染业务内容再拦截，统一展示"无权限访问"提示页（不自动重定向，含"返回工作台"按钮）。
- **403 与 401 表现差异**：403 只弹无权限提示不跳登录；401 清登录态跳 `/login`。
- **长内容与溢出**：表格列多、Prompt 正文长、知识库文档名长时需有截断/换行/滚动策略，避免布局撑破。

---

## 0. 模块边界与数据库说明

| 范围内 | 范围外 |
|--------|--------|
| 全平台 PC 端静态原型页面（登录、RBAC 状态、工作台、各业务模块、系统管理页）的设计、补全与交互演示 | React 正式页面实现、前端业务逻辑与接口对接 |
| 原型视觉 token、组件规范、权限态表现 | 后端接口、权限校验实现 |

- **数据库**：UI 原型模块**无数据表**（不涉及数据库设计，不新增或修改任何表；原型数据均为静态示例数据）。全平台数据库设计见 `database-plan.md`。

## 1. 设计系统基线

### 1.1 视觉 Token（以现有原型 `docs/ui/*.html` 为准）

| 类别 | 变量 | 值 | 用途 |
|------|------|----|------|
| 侧边栏 | `--sidebar-dark` | `#0F172A` | 左侧导航背景 |
| 侧边栏文字 | `--sidebar-text` | `#CBD5E1` | 未选中菜单项 |
| 主强调色 | `--accent` / `--sidebar-active` | `#2563EB` | 选中菜单、主按钮、链接 |
| 强调浅底 | `--accent-light` | `#DBEAFE` | 头像底、标签底 |
| 页面背景 | `--main-bg` | `#F1F5F9` | 内容区背景 |
| 卡片 | `--card` | `#FFFFFF` | 卡片/弹窗/表格底 |
| 边框 | `--border` | `#E2E8F0` | 分割线、边框 |
| 主文字 | `--text` | `#1E293B` | 正文与标题 |
| 次文字 | `--text-muted` | `#64748B` | 辅助说明、分组标题 |
| 成功 | `--success` | `#10B981` | 已发布/启用/已连接 |
| 警告 | `--warning` | `#F59E0B` | 索引中/草稿/待处理 |
| 危险 | `--danger` | `#EF4444` | 删除/禁用/失败/401 |
| 圆角 | `--radius-lg/md/sm` | `8px / 6px / 4px` | 卡片/控件/标签 |

字体：系统无衬线字体栈（`-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`）；基础字号 14px，行高 1.6，页面标题 24px 加粗。

### 1.2 通用布局与交互规范

| 区域/组件 | 规范 |
|-----------|------|
| 侧边栏 | 宽 240px、吸顶、全高；顶部分组标题 + 菜单项；底部当前用户信息；选中项蓝底白字 |
| 顶部栏 | 高 56px，面包屑用 `/` 分隔，末级加粗 |
| 内容区 | 内边距 24px，最大宽度 1200px 居中 |
| 统计卡片 | 3 列网格，数值突出、辅助说明弱化 |
| 表格 | 固定表头、行悬停高亮、行尾操作按钮；危险操作红色文字 |
| 弹窗 | 居中模态，遮罩半透明；删除等危险操作需二次确认 |
| 搜索/筛选 | 输入 + 回车或 500ms 防抖；筛选条件改变时重置页码 |
| 分页 | 上一页/页码/下一页 + 总数展示 |
| 反馈 | 顶部或右下角 Toast（成功/失败/无权限）；表单失焦校验 |
| 空态/错误态 | 无数据时显示引导按钮；加载失败显示重试入口 |

### 1.3 原型文件组织

| 原型文件 | 当前实际覆盖 | 状态 / 待补齐 |
|---------|-------------|--------------|
| `docs/ui/v1_dashboard.html` | 工作台 `/`；个人中心 `/profile`、个人设置 `/settings` 原型在此补充 | 已有工作台；个人页/设置页简化原型待补 |
| `docs/ui/v2_agents.html` | Agent 列表页 | 已有列表；创建/编辑表单、详情、测试、版本、监控原型需补充 |
| `docs/ui/v3_models.html` | 模型列表页（含供应商入口示意） | 已有列表；模型创建/编辑/测试与供应商完整页需补充 |
| `docs/ui/v4_prompts.html` | Prompt 列表页 | 已有列表；创建/编辑/版本页需补充 |
| `docs/ui/v5_kb.html` | 知识库列表页 | 已有列表；详情/文档/分段/检索测试页需补充 |
| `docs/ui/v6_tools.html` | 工具列表页 | 已有列表；注册/详情/测试页需补充 |
| `docs/ui/v7_conversations.html` | 对话日志列表页 | 已有列表；对话详情页需补充 |
| `docs/ui/v8_analytics.html` | 数据统计概览（时间范围切换、按 Agent/模型统计） | 已有概览；费用分析/效果评估子页需补充 |
| `docs/ui/v9_system.html` | 系统管理概览页（卡片入口 + 活跃告警 + 最近操作） | 已有概览；用户/角色/权限的列表、弹窗、分配界面及 API Key/审计/告警/设置子页原型需补充 |
| `docs/ui/v0_login.html` | 登录页（验证码、错误提示、loading） | 计划新增 |
| `docs/ui/v10_auth_states.html` | RBAC 状态页：无权限页、403 提示、菜单/按钮权限示例 | 计划新增 |

> 原型文件编号沿用 `v<序号>_<名称>.html`；新增登录页使用 `v0` 表示入口页，RBAC 状态页使用 `v10`。已有原型仅为列表/概览级演示，缺失的创建/详情/子页原型在 Task 2、Task 3 中补齐。

## 2. 页面设计清单（按模块）

### 2.1 登录与认证（RBAC）

| 页面 | 路由 | 布局要点 | 交互/状态 | 权限 |
|------|------|---------|----------|------|
| 登录页 | `/login` | 全屏居中卡片：品牌区 + 表单（用户名、密码、验证码输入 + 验证码图片刷新、登录按钮） | 验证码 5 分钟过期，点击图片刷新；登录中禁用按钮；错误按业务码展示文案：10001 验证码不存在或已过期、10005 验证码错误、10002 用户不存在、10003 密码错误、10004 账号已被禁用；成功后进入工作台 | 公开 |

### 2.2 系统管理（RBAC）

| 页面 | 路由 | 布局要点 | 交互/状态 | 权限 |
|------|------|---------|----------|------|
| 用户管理 | `/system/users` | 顶部搜索框 + "新建用户"按钮；统计/表格列：用户名、邮箱、状态、角色、操作（分配角色/删除）；分页 | 新建用户弹窗；分配角色弹窗（角色多选，保存后即时生效提示）；删除二次确认；无 `user:create` 隐藏新建按钮，无 `user:delete` 隐藏删除，无 `role:assign` 隐藏分配角色 | `user:list` 进入；按钮见 rbac 计划 |
| 角色管理 | `/system/roles` | 搜索 + "新建角色"；表格：编码、名称、描述、权限数、操作（编辑/分配权限/删除） | 新建/编辑弹窗；分配权限弹窗按模块分组展示全部权限码；删除二次确认 | `role:list` 进入 |
| 权限管理 | `/system/permissions` | 统计卡片（总权限数、模块分布）+ 搜索 + "新建权限"；表格：ID、模块标签、权限编码、名称、描述、操作 | 创建/编辑弹窗（编辑时编码只读）；删除二次确认；支持通配权限码展示（如 `agent:*` 以"通配"标签标识） | `permission:list` 进入 |
| API Key / 审计 / 告警 / 设置 | `/system/*` | 以 v9 概览页的卡片/表格样式为基线，子页原型需按计划补充，后端未实现 | 仅登录可见，V2 不做权限码 | 仅需登录 |

### 2.3 业务模块页面

| 模块 | 页面与路由 | 原型 | 关键权限态 |
|------|-----------|------|-----------|
| Agent | 列表 `/agents`、创建 `/agents/create`、详情 `/agents/:id`、编辑 `/agents/:id/edit`、测试 `/agents/:id/test`、版本 `/agents/:id/versions`、监控 `/agents/:id/monitor` | `v2_agents.html` | 菜单需 `agent:list`；新建/编辑/删除/启动/停止/发布/回滚按钮按权限显示；测试页入口需 `agent:list`（V2 无独立测试权限码） |
| 模型 | 列表 `/models`、创建 `/models/create`、编辑 `/models/:id/edit`、测试 `/models/:id/test`、供应商 `/models/providers` | `v3_models.html` | 菜单需 `model:list` 或 `provider:list`；页面内"供应商管理"入口需 `provider:list` |
| Prompt | 列表 `/prompts`、创建 `/prompts/create`、编辑 `/prompts/:id/edit`、版本 `/prompts/:id/versions` | `v4_prompts.html` | 菜单需 `prompt:list`；发布/回滚/删除按钮按权限显示 |
| 知识库 | 列表 `/knowledge`、创建 `/knowledge/create`、详情 `/knowledge/:id`、文档 `/knowledge/:id/documents`、分段 `/knowledge/:id/segments`、检索测试 `/knowledge/:id/test` | `v5_kb.html` | 菜单需 `knowledge:list`；上传文档、重试、编辑分段、删除、检索测试按权限显示 |
| 工具 | 列表 `/tools`、创建 `/tools/create`、详情 `/tools/:id`；编辑 `/tools/:id/edit`（待需求方审批的路由变更） | `v6_tools.html` | 菜单需 `tool:list`；启用/禁用/测试/删除按权限显示；编辑路由若获批则需 `tool:update` |
| 工作台 | `/` | `v1_dashboard.html` | 仅需登录 |
| 对话日志 | `/conversations`、`/conversations/:id` | `v7_conversations.html` | 仅需登录，后端未实现 |
| 数据统计 | `/analytics`、`/analytics/costs`、`/analytics/evaluation` | `v8_analytics.html` | 仅需登录，后端未实现 |

### 2.4 RBAC 界面状态（`v10_auth_states.html` 需覆盖）

| 状态 | 表现 |
|------|------|
| 侧边栏菜单裁剪 | 只展示有权限的菜单；工作台、对话日志、数据统计及系统管理的 API Key/审计/告警/设置子页仅需登录，对所有已登录用户始终可见，因此"系统管理"父级对已登录用户始终显示 |
| 模型管理菜单分支 | 同时有 `model:list` 与 `provider:list` → 点击进 `/models`，页面内可见"供应商管理"入口；仅有 `provider:list` → 点击直接进 `/models/providers` |
| 按钮隐藏 | 无权限的操作按钮不渲染（如只读账号看不到新建/编辑/删除/发布/回滚/启用/禁用/分配） |
| 无权限页面 | 直接访问无权限路由：展示锁形图标 + "无权限访问" + 返回工作台按钮，不渲染业务内容；**不自动重定向**（全平台统一采用此表现） |
| 403 提示 | 右上角 Toast："无权限执行该操作"，停留在当前页，不清除登录态 |
| 401 处理 | 清除本地 token 并跳转 `/login`（页面级不单独展示） |
| 权限变更生效 | 后端每次请求实时鉴权，管理员修改角色权限后下一次接口请求立即按新权限判断；前端菜单与按钮在刷新页面（重新拉取 `/users/me`）后更新；原型可标注说明文案 |

## 3. 原型制作规范

| 规范项 | 要求 |
|--------|------|
| 文件 | `docs/ui/v*.html`，UTF-8，`lang="zh-CN"`，`<title>` 格式 `辰光 Agent - <页面名>` |
| 样式 | 单文件 `<style>` 内联，复用第 1.1 节 CSS 变量，不引入外部样式库 |
| 脚本 | 单文件 `<script>` 原生 JS；实现 Tab 切换、弹窗开关、搜索过滤、分页示意、Toast 提示 |
| 数据 | 中文示例数据，列表不少于 8 条，分页可切换；状态标签使用 success/warning/danger 语义色 |
| 可访问性 | 语义化标签 `header/nav/main/section`；对比度满足 WCAG AA；支持 `prefers-reduced-motion` |
| 响应式 | 仅适配桌面宽度（≥1280px 最佳，1024px 可用）；窗口过窄时侧边栏可折叠为图标 |
| 权限演示 | 新增 `v10_auth_states.html` 内置角色切换（管理员/只读运营/仅供应商），动态展示菜单与按钮裁剪效果 |

## 4. 实施任务

### Task 1: 现有原型审计与设计基线固化

**Files:**
- Read: `docs/ui/v1_dashboard.html` ~ `docs/ui/v9_system.html`、`docs/design/ui/ChenguangAgentDesign.md`
- Create: `docs/design/plans/ui-prototype-plan.md`（本文件）

**Interfaces:**
- Consumes: 上述原型文件与设计说明
- Produces: 第 1 节设计系统基线、第 2 节页面清单

- [ ] **Step 1:** 核对 9 个现有原型页面与 `App.tsx` 路由映射，确认无遗漏模块。
- [ ] **Step 2:** 提取各原型的公共 CSS 变量与布局结构，登记到第 1.1 节。
- [ ] **Step 3:** 标记设计说明与原型色值冲突，明确以原型 CSS 变量为准。
- [ ] **Step 4:** 将页面清单与权限要求写入第 2 节。

### Task 2: 补充认证与 RBAC 状态原型

**Files:**
- Create: `docs/ui/v0_login.html`
- Create: `docs/ui/v10_auth_states.html`

**Interfaces:**
- Consumes: 第 1.1 节设计 token、第 2.4 节状态清单
- Produces: 登录页原型与 RBAC 状态演示原型（仅 HTML/CSS/JS 静态页面）

- [ ] **Step 1:** 按第 2.1 节设计登录页布局与 5 类业务错误提示态。
- [ ] **Step 2:** 按第 2.4 节设计角色切换演示：管理员（全菜单）、只读运营（仅查看菜单/无操作按钮）、仅 `provider:list`（模型管理可见并直达供应商页；仅需登录的工作台/对话日志/数据统计/系统管理其余子页仍显示，用户/角色/权限 RBAC 子菜单隐藏）。
- [ ] **Step 3:** 补充无权限访问页、403 Toast、操作按钮隐藏的前后对比示意。
- [ ] **Step 4:** 浏览器打开两个文件，逐项核对第 5 节验收表。

### Task 3: 业务模块与系统管理缺失原型补齐

**Files:**
- Modify: `docs/ui/v1_dashboard.html`、`docs/ui/v2_agents.html`、`docs/ui/v3_models.html`、`docs/ui/v4_prompts.html`、`docs/ui/v5_kb.html`、`docs/ui/v6_tools.html`、`docs/ui/v7_conversations.html`、`docs/ui/v8_analytics.html`、`docs/ui/v9_system.html`

**Interfaces:**
- Consumes: 各模块计划书的页面与按钮权限清单
- Produces: 覆盖第 2 节全部页面与状态的静态原型

> 主责划分：`docs/ui/v*.html` 原型的修改以本计划 Task 2/3 为**唯一主责**；各模块计划中的 Task 4 仅做对照核对，不再并行修改原型文件，避免冲突。

- [ ] **Step 0:** 工作台：**新增"新建 Agent/新建知识库"快捷入口及按 `agent:create` / `knowledge:create` 隐藏均为待需求方确认的建议项**，确认后再在 `v1_dashboard.html` 中新增入口与权限隐藏态；未确认前原型保持现状。
- [ ] **Step 1:** Agent：在 `v2_agents.html` 补齐创建/编辑表单、详情、测试、版本管理、监控页面原型，并体现 `agent:*` 按钮权限隐藏态。
- [ ] **Step 2:** 模型/供应商：在 `v3_models.html` 补齐模型创建/编辑/测试页面、供应商完整管理页原型，体现"仅 `provider:list` 直达供应商页"与"同时具备两权限"的入口差异。
- [ ] **Step 3:** Prompt：在 `v4_prompts.html` 补齐创建/编辑（变量定义、预览）、版本历史与回滚页面原型。
- [ ] **Step 4:** 知识库：在 `v5_kb.html` 补齐详情（文档/概览/配置 Tab）、文档列表、分段管理、检索测试页面原型。
- [ ] **Step 5:** 工具：在 `v6_tools.html` 补齐注册表单（按类型切换配置）、工具详情与测试调用页面原型。
- [ ] **Step 6:** 对话日志/数据统计：在 `v7_conversations.html` 补齐对话详情（轮次 + 链路追踪），在 `v8_analytics.html` 补齐费用分析与效果评估子页。
- [ ] **Step 7:** 系统管理：在 `v9_system.html` 补齐用户/角色/权限管理列表、新建/编辑弹窗、分配角色与分配权限弹窗，以及 API Key/审计/告警/设置子页；同时补充列表空态、加载失败重试、删除确认弹窗原型。
- [ ] **Step 8:** 在 `v1_dashboard.html` 补充个人页（用户名、邮箱、角色、权限数量只读展示）与个人设置页简化原型。
- [ ] **Step 9:** 浏览器逐一打开核对第 5 节验收表 U1–U6。

## 5. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| U1 | 页面覆盖 | 工作台、Agent、模型/供应商、Prompt、知识库、工具、对话日志、数据统计、系统管理、个人中心/个人设置、登录、RBAC 状态页全部有原型 |
| U2 | 静态可开 | 所有原型 HTML 双击可在浏览器打开，无外部依赖报错 |
| U3 | 视觉一致 | 统一使用第 1.1 节 CSS 变量，无孤立配色 |
| U4 | 权限态完整 | 原型可演示菜单隐藏（仅需登录菜单始终可见）、仅 `provider:list` 直达供应商、按钮隐藏、无权限页、403 提示；工作台快捷入口权限隐藏为待确认建议项（确认后计入） |
| U5 | 交互完整 | 搜索、筛选、分页、弹窗、Toast、删除确认、加载/空/错误态均可在原型中触发 |
| U6 | 无移动端设计 | 原型不包含移动端/小程序页面与适配要求 |

## 6. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| 设计说明文档色值与原型不一致 | 开发视觉口径混乱 | 已决定以 `docs/ui/*.html` CSS 变量为基线，并在计划中记录 |
| 原型与 React 页面双向维护 | 原型滞后于实现 | 原型仅作为设计基线，实现阶段以计划书页面清单+权限表为准 |
| `v0`/`v10` 新文件命名是否纳入既有编号体系 | 文档检索困难 | 在 `architecture-plan.md` 与本文件第 1.3 节登记 |
