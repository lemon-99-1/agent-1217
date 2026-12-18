# 辰光 Agent 平台 · UI 原型（V3.0 / Glacier Dawn 冰川晨光）

> 基于 `docs/prd/PROJECT_SPEC_V3.md` 与 `docs/design/plans/*.md`（11 份计划书）生成的静态高保真 UI 原型。
> 纯 HTML + CSS + JavaScript，无构建依赖、无外部 CDN 资源，双击即可在浏览器打开；同时提供每个页面的 2× 高清整页 PNG。

## 1. 目录结构

```
docs/design/ui/
├── index.html                    # 原型总览 / 画廊（作为项目交付入口）
├── README.md                     # 本说明
├── assets/
│   ├── css/
│   │   ├── theme.css             # 设计 token、布局外壳、按钮/表格/弹窗/提示等公共组件
│   │   ├── pages.css             # 登录、工作台、表单、Playground、知识库、权限演示、画廊等页面样式
│   │   └── utilities.css         # 原型使用的原子工具类（宽度/间距/字号/颜色等，供各页面组合复用）
│   └── js/
│       ├── data.js               # 导航配置、演示角色与权限集合、当前用户
│       ├── charts.js             # 无依赖 SVG 图表（面积图、柱状图、环形图、迷你折线）
│       ├── app.js                # 外壳渲染（侧边栏/顶栏）、权限裁剪、弹窗/Toast/筛选/Tab/搜索面板
│       └── pages.js              # 登录验证码、表单实时预览、版本切换、工具类型切换、权限态演示交互
├── screenshots/                  # 41 张 2× 高清 PNG（3200px 宽）
└── *.html                        # 38 个业务与状态页面（见第 3 节清单）
```

**静态资源分离**：所有页面均不包含 `<style>` 标签、内联 `<script>` 代码或行内 `style` 属性；全部样式（含进度条宽度、间距、字号等原子工具类）位于 `assets/css/`，全部脚本位于 `assets/js/`，HTML 仅负责结构与内容。滑块进度等动态状态由 JS 通过 CSS 变量设置。

## 2. 视觉设计系统：Glacier Dawn / 冰川晨光

- **主题定位**：商用、科技感、偏向淡蓝色；不使用红色、粉红或高饱和异色。失败 / 告警 / 需要注意的状态统一采用**琥珀色**（`#BE780B` / `#C58318`），成功状态使用蓝绿（`#0B9784`），删除等危险操作使用深墨蓝或琥珀色描边按钮。
- **核心色板**：
  | Token | 色值 | 用途 |
  |-------|------|------|
  | Ink | `#0A213B` | 深墨蓝侧边栏、深色展示卡片、主文字 |
  | Azure | `#1A69DC` | 主按钮、选中态、链接、图表主色 |
  | Sky | `#68C8EE` | 高亮、图表辅助色、晨光强调 |
  | Ice | `#E6F4FC` | 浅底标签、选中项背景 |
  | Canvas | `#F1F7FC` | 页面背景（配合晨光径向渐变与点阵纹理） |
  | Success | `#0B9784` | 运行中 / 已完成 / 已连接 / 成功 |
  | Amber | `#BE780B` | 警告 / 失败 / 异常 / 即将到期（替代红色） |
- **字体**：中文使用 `Microsoft YaHei UI / PingFang SC` 系统字体栈；数字与大标题使用 Windows 自带的 `Bahnschrift`（技术感更强的等宽感数字）；代码使用 `Cascadia Code / Consolas`。
- **版式**：固定侧边栏 252px + 毛玻璃顶栏 64px + 内容区最大宽度 1380px 居中；卡片圆角 14px，8px 间距体系；核心 KPI 卡片采用深墨蓝「晨光」特色卡片作为视觉锚点；内页统一「页面标题 + 说明 + 右上操作区」结构。
- **可访问性**：语义化标签 `aside / header / main / nav / section`；可见键盘焦点；图标按钮均带 `title` 或 `aria-label`；支持 `prefers-reduced-motion`。

## 3. 页面清单（38 个页面 + 总览）

### 3.1 登录、权限与个人

| 页面 | 文件 | 路由 | 权限 |
|------|------|------|------|
| 登录 | `login.html` | `/login` | 公开（验证码 + 账号密码 + 业务错误码 10001/10005/10002/10003/10004 演示；演示账号 admin / operator / guest） |
| 工作台 | `dashboard.html` | `/` | 仅需登录 |
| RBAC 权限态演示 | `auth-states.html` | 演示页 | 角色切换、菜单/路由/按钮裁剪、无权限页、403/401 |
| 个人中心 | `profile.html` | `/profile` | 仅需登录 |
| 个人设置 | `settings.html` | `/settings` | 仅需登录 |

### 3.2 Agent 管理

| 页面 | 文件 | 路由 | 权限 |
|------|------|------|------|
| Agent 列表 | `agents.html` | `/agents` | `agent:list` |
| 新建 / 编辑 Agent | `agent-form.html`（`?mode=edit` 进入编辑态） | `/agents/create`、`/agents/:id/edit` | `agent:create` / `agent:update` |
| Agent 详情 | `agent-detail.html` | `/agents/:id` | `agent:list` |
| 在线测试 | `agent-test.html` | `/agents/:id/test` | `agent:list` |
| 版本管理 | `agent-versions.html` | `/agents/:id/versions` | `agent:list` / `agent:rollback` |
| 运行监控 | `agent-monitor.html` | `/agents/:id/monitor` | `agent:list` |

### 3.3 模型与供应商 / Prompt / 知识库 / 工具

| 页面 | 文件 | 路由 | 权限 |
|------|------|------|------|
| 模型列表 | `models.html` | `/models` | `model:list` |
| 添加 / 编辑模型 | `model-form.html?mode=edit` | `/models/create`、`/models/:id/edit` | `model:create` / `model:update` |
| 模型测试 | `model-test.html` | `/models/:id/test` | `model:list` |
| 供应商管理 | `providers.html` | `/models/providers` | `provider:list`（仅此权限时模型管理菜单直达本页） |
| Prompt 列表 | `prompts.html` | `/prompts` | `prompt:list` |
| 新建 / 编辑 Prompt | `prompt-form.html?mode=edit` | `/prompts/create`、`/prompts/:id/edit` | `prompt:create` / `prompt:update` |
| Prompt 版本历史 | `prompt-versions.html` | `/prompts/:id/versions` | `prompt:list` / `prompt:rollback` |
| 知识库列表 | `knowledge.html` | `/knowledge` | `knowledge:list` |
| 新建知识库 | `knowledge-form.html` | `/knowledge/create` | `knowledge:create` |
| 知识库详情（文档 / 概览 / 配置 Tab） | `knowledge-detail.html` | `/knowledge/:id` | `knowledge:list`；上传 `knowledge:upload`；编辑 `knowledge:update` |
| 分段管理 | `knowledge-segments.html` | `/knowledge/:id/segments` | `knowledge:list`；编辑 `knowledge:update`；删除 `knowledge:delete` |
| 检索测试 | `knowledge-test.html` | `/knowledge/:id/test` | `knowledge:test` |
| 工具列表 | `tools.html` | `/tools` | `tool:list` |
| 注册 / 编辑工具 | `tool-form.html?mode=edit` | `/tools/create` | `tool:create` / `tool:update` |
| 工具详情与测试 | `tool-detail.html` | `/tools/:id` | `tool:list`；测试 `tool:test`；启停 `tool:update` |

### 3.4 对话日志、数据统计、系统管理与扩展页

| 页面 | 文件 | 路由 | 权限 |
|------|------|------|------|
| 对话日志 | `conversations.html` | `/conversations` | 仅需登录（后端未实现，演示数据） |
| 对话详情（轮次 + 链路追踪） | `conversation-detail.html` | `/conversations/:id` | 仅需登录 |
| 数据统计 · 用量概览 | `analytics.html` | `/analytics` | 仅需登录 |
| 费用分析 | `analytics-costs.html` | `/analytics/costs` | 仅需登录 |
| 效果评估 | `analytics-evaluation.html` | `/analytics/evaluation` | 仅需登录 |
| 用户管理 | `system-users.html` | `/system/users` | `user:list`；按钮 `user:create` / `user:delete` / `role:assign` |
| 角色管理 | `system-roles.html` | `/system/roles` | `role:list`；按钮 `role:create` / `role:update` / `role:delete` / `role:assign-permission` |
| 权限管理 | `system-permissions.html` | `/system/permissions` | `permission:list`；按钮 `permission:create` / `permission:update` / `permission:delete` |
| API 密钥 | `system-api-keys.html` | `/system/api-keys` | 仅需登录（Mock） |
| 审计日志 | `system-audit.html` | `/system/audit` | 仅需登录（Mock，含 403 拒绝记录） |
| 告警规则 | `system-alerts.html` | `/system/alerts` | 仅需登录（Mock） |
| 系统配置 | `system-settings.html` | `/system/settings` | 仅需登录（Mock） |
| 原型总览 | `index.html` | — | 画廊入口，所有卡片可跳转对应页面 |

## 4. 交互说明

- **页面跳转**：侧边栏菜单、面包屑、卡片、行内链接、按钮与弹窗动作均在页面间真实链接。
- **全局搜索**：顶栏搜索框或 `Ctrl + K` 打开快速前往面板。
- **列表筛选**：支持关键词搜索与下拉筛选（如 Agent 类型/状态、模型供应商/状态、Prompt 分类/状态、知识库状态、工具类型/状态、用户角色/状态等），结果计数实时更新。
- **弹窗与二次确认**：删除类操作统一弹出确认框并提示影响范围；新建用户 / 角色 / 权限 / 供应商 / 密钥 / 告警 / 发布版本等均有独立弹窗。
- **Toast 提示**：所有演示操作点击后给出成功 / 信息 / 警告提示（右下角顶部）。
- **表单实时预览**：`prompt-form.html` 右侧实时渲染 `{{变量}}` 替换结果；`tool-form.html` 切换工具类型时切换 HTTP API / 内置 / 自定义函数配置并更新 Function Calling 定义预览。
- **版本切换**：`agent-versions.html`、`prompt-versions.html` 点击左侧版本时间线更新右侧快照与变更说明。
- **知识库详情**：`knowledge-detail.html` 提供文档管理 / 概览 / 配置三个 Tab。
- **登录演示**：`login.html` 验证码可点击刷新；「一键填入」填充 `admin / 123456` 与当前验证码；按 PRD 顺序演示业务码 10001（验证码失效）/ 10005（验证码错误）/ 10002（用户不存在）/ 10004（账号禁用，演示账号 `guest`）/ 10003（密码错误）；`admin` 登录进入工作台，`operator` 登录进入只读运营态工作台。

## 5. RBAC 权限态演示

任意业务页面支持通过 URL 查询参数切换演示角色，菜单、侧边栏入口与按钮会实时按权限规则裁剪：

- `?role=admin`：超级管理员（`is_superuser = true`），全部菜单与按钮可见。
- `?role=operator`：只读运营，仅拥有 9 项查看权限（`user:list`、`role:list`、`permission:list`、`provider:list`、`model:list`、`prompt:list`、`knowledge:list`、`tool:list`、`agent:list`），写操作按钮不渲染。
- `?role=provider`：仅 `provider:list`，模型管理菜单直达 `providers.html`，其余业务菜单隐藏。

示例：`agents.html?role=operator`、`providers.html?role=provider`、`auth-states.html?role=provider`。

`auth-states.html` 另外展示：无权限访问提示页（不自动重定向、不渲染业务内容）、403 Toast 与 401 跳转登录的差异、菜单与路由权限矩阵，以及三种演示角色的权限清单。对应的额外截图：`auth-states-admin.png`、`auth-states-provider.png`。

**路由守卫**：38 个页面均配置了路由所需权限码（如 `/agents/create` 仅需 `agent:create`、`/agents/:id/edit` 仅需 `agent:update`、`/knowledge/:id/test` 需要 `knowledge:test`）。直接访问无权限页面时，业务内容不会渲染，而是显示「无权限访问」提示页与「返回工作台」入口；`?role=` 会随侧栏、面包屑及正文内链接自动透传（登录页 / 退出登录除外）。

## 6. 页面截图规范

- 位置：`docs/design/ui/screenshots/`；
- 尺寸：视口宽度 1600px，设备像素比 2×，输出宽度 3200px；除总览页 `index.png`（1600×1124 视口封面）外均为**整页长截图**；
- 命名与页面文件一一对应（`<page>.html` → `screenshots/<page>.png`），另含两张权限变体截图；
- 接口约定与页面内容基于 PRD V3 与各模块计划书；对话日志、数据统计与系统扩展页为前端 Mock 演示数据（PRD 中后端未实现），页面已标注。

## 7. 本地查看

```bash
# 方式一：直接双击打开
docs/design/ui/index.html

# 方式二：本地静态服务器（可选）
cd docs/design/ui
python -m http.server 5174
# 浏览器访问 http://localhost:5174/index.html
```

## 8. 与正式前端（app/）的关系

本原型仅作为设计基线与验收参考，不参与打包与构建。正式 React 页面实现时以本原型的视觉 token、页面布局与权限态表现为蓝本，功能字段与接口以 `docs/prd/PROJECT_SPEC_V3.md` 为准。
