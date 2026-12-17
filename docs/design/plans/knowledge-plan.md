# 知识库管理模块实施计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成 RAG 知识库模块的设计与实施计划：知识库创建与配置、文档上传与处理、分段管理、检索测试、前端页面与权限控制。

**Architecture:** 后端 `src/modules/knowledge/` 五件套，数据落 `knowledge_bases`、`documents`、`segments` 三表；文档文件存储采用 MinIO，不可用时自动降级本地目录（`STORAGE_BACKEND` 配置）；文档上传后异步分段处理并维护分段/文档计数；前端页面 `/knowledge/**`（`app/src/pages/knowledge/`），V2 补 `knowledge:*` 权限并控制菜单、路由、按钮。

**Tech Stack:** FastAPI（文件上传）+ SQLAlchemy 2.0 异步 ORM + Pydantic v2；本地目录 / MinIO 对象存储；前端 React 19 + TypeScript + Tailwind + Shadcn UI。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第 7.2、8.3、15 节；`docs/PROJECT_SPEC.md` 第五节、第十二节；`docs/design/plans/rbac-plan.md`。

> **现状说明**：当前 `src/modules/knowledge/service.py` 中文档异步分段处理仍为 TODO、检索测试返回 `None`（未实现）。本计划 Task 2 的异步处理、关键词检索测试等属于**待需求方确认扩展项**（见下方范围层级标注），确认前**不纳入默认 V2 验收**；V2 必做仅限接口权限依赖（Task 1）与前端权限控制（Task 3）。若确认纳入，解析范围限于文本类格式（txt/md/html/csv），PDF/DOC/DOCX/XLS/XLSX 仅校验并存储，复杂解析不在 V2 范围（不新增第三方依赖）。

## Global Constraints

- 前后端分离、PC 端；不做移动端与小程序。
- 统一响应 `{ code, message, data }`；分页 `{ items, total, page, page_size }`。
- V2 不改 `knowledge_bases`、`documents`、`segments` 表结构；接口路径与字段保持兼容。
- 所有接口需登录并按第 5 节声明权限码。
- 文件存储必须同时兼容本地目录与 MinIO；本计划书只写设计，不写实现代码。

### 范围层级标注（与 `architecture-plan.md` 第 8 节三层范围一致）

| 层级 | 含义 | 本模块对应任务/验收项 |
|------|------|----------------------|
| **V2 必做** | PRD V2 明确要求的 RBAC 内容 | Task 1（权限依赖），Task 3 权限按钮，K1、K7 |
| **V2 契约修复** | 不修复会导致 V2 验收无法通过的契约对齐 | 无 |
| **待确认扩展** | 超出 RBAC 范围，需需求方确认后才纳入本次交付；未确认可拆到后续批次 | Task 2 全部（document_id 过滤 43004/43005/20MB、异步分段处理、非文本终态、重试计数、关键词检索测试）、K2–K6 |

> 未获需求方确认的“待确认扩展”项不得默认作为 V2 验收依据；确认后同步写入 PRD 变更记录再实施。

## Review Focus

- **上传文件类型与大小**：兼容现有 `src/modules/knowledge/service.py` 的 MIME 白名单（pdf、doc、docx、txt、md、html、csv、xls、xlsx，不收紧原契约）；不支持的类型返回业务错误 `43002` 而非 500；空文件返回 `43005`（文件为空）；单文件大小上限默认 **20MB**（后端常量可配置），超限返回业务码 `43004`「文件大小超过限制」（`43003` 已被现有"分段不存在"占用，不得复用）。
- **删除级联与计数一致性**：删除知识库级联删除文档与分段；删除文档级联删除该文档分段；删除后需同步更新 `knowledge_bases.document_count`、`segment_count` 与 `documents.segment_count`。
- **分段归属一致**：`segments.knowledge_base_id` 与 `segments.document_id` 必须一致，按库过滤分段时不能混入其他文档。
- **失败文档重试**：仅 `status=failed` 文档可重试（现有业务码 `43011`）；重试需清理旧分段并重置状态为 `pending/processing`，非失败态返回 `43011`。
- **检索测试边界**：无文档/无分段的知识库检索测试应返回空结果列表而非报错；`top_k`、`similarity_threshold` 生效。
- **权限拆分**：上传文档需 `knowledge:upload` 而非 `knowledge:update`；检索测试需 `knowledge:test`；文档重试归 `knowledge:update`。

---

## 1. 模块边界

| 范围内 | 范围外 |
|--------|--------|
| 知识库创建、列表、详情、更新、配置更新、删除 | 真实向量数据库（pgvector）选型与部署（按现有实现存储方式） |
| 文档上传、列表、删除、失败重试、分段查看/编辑/删除 | 文档在线预览编辑 |
| 检索测试 | Agent RAG 配置绑定（见 `agent-plan.md`） |
| `/knowledge/**` 页面与权限控制 | 对话日志检索链路 |

## 2. 架构设计

### 2.1 调用链路

```
/knowledge 页面（React）
  → services/knowledge.ts（getKnowledgeBases / getKnowledgeBase / createKnowledgeBase / updateKnowledgeBase / updateKnowledgeBaseConfig / deleteKnowledgeBase / getDocuments / uploadDocument / deleteDocument / retryDocument / getSegments / getDocumentSegments / updateSegment / testRetrieval）
  → ApiClient（Bearer token）
  → /api/v1/knowledge-bases/**（src/modules/knowledge/api.py）
  → require_permission("knowledge:xxx")
  → KnowledgeService → Repository → knowledge_bases / documents / segments
                    → 文件存储（本地目录 / MinIO）
                    → 后台任务：解析 → 分段 → 写入 segments → 更新计数/状态
```

### 2.2 前端路由与权限

| 路由 | 所需权限 | 页面 |
|------|---------|------|
| `/knowledge`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments` | `knowledge:list` | 知识库列表、详情、文档、分段 |
| `/knowledge/create` | `knowledge:create` | 创建知识库 |
| `/knowledge/:id/test` | `knowledge:test` | 检索测试 |

- 侧边栏"知识库管理"：`knowledge:list`。
- 操作按钮：新建 `knowledge:create`；编辑/改配置/重试/编辑分段 `knowledge:update`；删除库/文档/分段 `knowledge:delete`；上传文档 `knowledge:upload`；检索测试 `knowledge:test`。

## 3. UI 页面设计（静态原型 HTML + CSS + JavaScript）

原型基线：`docs/ui/v5_kb.html`；设计 token 见 `ui-prototype-plan.md` 第 1.1 节。

| 页面/状态 | 布局要点 | 交互与校验 | 权限态 |
|----------|---------|-----------|--------|
| 知识库列表（`/knowledge`） | 统计卡片（知识库数、文档总数、分段总数）；搜索 + "新建知识库"；表格/卡片列：名称、描述、状态（就绪绿/索引中黄/异常红/为空灰）、文档数、分段数、向量模型、操作（查看/删除） | 搜索防抖；分页；删除二次确认提示将删除全部文档与分段 | 无 `knowledge:create` 隐藏新建；无 `knowledge:delete` 隐藏删除 |
| 创建知识库（`/knowledge/create`） | 左右两栏：左=基本信息（名称、描述、Embedding 模型）；右=分段策略（方式 fixed/sentence/paragraph、大小 tokens、重叠 tokens）与检索策略（vector/fulltext/hybrid、top_k、相似度阈值） | 数值范围校验（重叠 ≤ 分段大小、top_k ≥1、阈值 0–1）；创建成功跳详情页 | 需 `knowledge:create` |
| 知识库详情（`/knowledge/:id`） | 头部摘要 + Tab：文档管理 / 概览 / 配置 | Tab 切换；配置 Tab 可编辑并保存（`knowledge:update`）；文档表格分页 + "查看分段"抽屉 + 上传文档按钮 + 失败重试；状态自动/手动刷新 | 上传需 `knowledge:upload`；编辑配置与重试需 `knowledge:update`；删除需 `knowledge:delete` |
| 文档列表（`/knowledge/:id/documents`） | 表格：文件名、类型、大小、状态（已完成绿/处理中黄/失败红/待处理灰）、分段数、字数、上传者、处理时间、操作（查看分段/重试/删除）；分页 | 失败行显示错误信息与重试；查看分段打开抽屉/分段页 | 重试 `knowledge:update`；删除 `knowledge:delete` |
| 分段管理（`/knowledge/:id/segments`） | 顶部文档下拉过滤；表格：序号、内容摘要（截断，点击展开/编辑）、字数、Token 数、命中次数、操作（编辑/删除）；分页 | 编辑弹窗修改分段内容；删除确认 | 编辑 `knowledge:update`；删除 `knowledge:delete` |
| 检索测试（`/knowledge/:id/test`） | 左右两栏：左=查询输入、top_k 与阈值调节（回填知识库配置）、测试按钮；右=命中分段列表（相似度分数、来源文档、内容片段） | 无结果展示空态；请求中 loading；错误展示可读消息 | 需 `knowledge:test` |
| 空态/错误态 | 无知识库引导新建；无文档引导上传（需 `knowledge:upload`）；加载失败重试 | — | 按权限隐藏引导按钮 |

## 4. 数据库设计

### 4.1 概念模型（类图）

```mermaid
classDiagram
    class KnowledgeBase {
        +id
        +name
        +description
        +status
        +document_count
        +segment_count
        +embedding_model
        +chunk_method
        +chunk_size
        +chunk_overlap
        +retrieval_strategy
        +top_k
        +similarity_threshold
        +created_by
        +documents: Document[]
    }
    class Document {
        +id
        +knowledge_base_id
        +file_name
        +file_type
        +file_size
        +minio_path
        +status
        +segment_count
        +word_count
        +error_message
        +uploaded_by
        +processed_at
        +segments: Segment[]
    }
    class Segment {
        +id
        +knowledge_base_id
        +document_id
        +position
        +content
        +word_count
        +token_count
        +hit_count
    }
    KnowledgeBase "1" --> "*" Document : 包含
    Document "1" --> "*" Segment : 切分为
    KnowledgeBase "1" --> "*" Segment : 冗余归属
```

### 4.2 物理模型（ER 图）

```mermaid
erDiagram
    KNOWLEDGE_BASES ||--o{ DOCUMENTS : "包含"
    DOCUMENTS ||--o{ SEGMENTS : "切分为"
    KNOWLEDGE_BASES ||--o{ SEGMENTS : "冗余归属"

    KNOWLEDGE_BASES {
        bigint id PK
        varchar name "200"
        varchar description "500, 可空"
        varchar status "50, 默认 empty: ready/indexing/error/empty"
        int document_count "默认 0"
        int segment_count "默认 0"
        varchar embedding_model "100, 默认 text-embedding-ada-002"
        varchar chunk_method "20, 默认 fixed: fixed/sentence/paragraph"
        int chunk_size "默认 500 (tokens)"
        int chunk_overlap "默认 50 (tokens)"
        varchar retrieval_strategy "20, 默认 hybrid: vector/fulltext/hybrid"
        int top_k "默认 5"
        float similarity_threshold "默认 0.7"
        varchar created_by "100, 可空"
        datetime created_at
        datetime updated_at
    }
    DOCUMENTS {
        bigint id PK
        bigint knowledge_base_id FK "knowledge_bases.id CASCADE"
        varchar file_name "500"
        varchar file_type "50: pdf/doc/docx/txt/md/html/csv/xls/xlsx"
        varchar file_size "50, 可空"
        varchar minio_path "1000, 可空"
        varchar status "50, 默认 pending: pending/processing/completed/failed"
        int segment_count "默认 0"
        int word_count "默认 0"
        text error_message "可空"
        varchar uploaded_by "100, 可空"
        datetime processed_at "可空"
        datetime created_at
        datetime updated_at
    }
    SEGMENTS {
        bigint id PK
        bigint knowledge_base_id FK "knowledge_bases.id CASCADE"
        bigint document_id FK "documents.id CASCADE"
        int position "文档内序号"
        text content
        int word_count "默认 0"
        int token_count "默认 0"
        int hit_count "默认 0"
        datetime created_at
        datetime updated_at
    }
```

### 4.3 数据字典

| 表.字段 | 类型 | 约束/默认 | 说明 |
|---------|------|----------|------|
| `knowledge_bases.name` | Varchar(200) | 必填 | 名称 |
| `knowledge_bases.description` | Varchar(500) | 可空 | 描述 |
| `knowledge_bases.status` | Varchar(50) | 默认 `empty` | `ready/indexing/error/empty` |
| `knowledge_bases.document_count` / `segment_count` | Integer | 默认 0 | 冗余计数 |
| `knowledge_bases.embedding_model` | Varchar(100) | 默认 `text-embedding-ada-002` | 向量化模型 |
| `knowledge_bases.chunk_method` / `chunk_size` / `chunk_overlap` | Varchar(20) / Integer / Integer | `fixed` / 500 / 50 | 分段策略 |
| `knowledge_bases.retrieval_strategy` / `top_k` / `similarity_threshold` | Varchar(20) / Integer / Float | `hybrid` / 5 / 0.7 | 检索策略 |
| `documents.knowledge_base_id` | BigInt | FK → `knowledge_bases.id`，CASCADE | 所属知识库 |
| `documents.file_name` / `file_type` / `file_size` | Varchar | 必填 / 必填 / 可空 | 文件元数据 |
| `documents.minio_path` | Varchar(1000) | 可空 | 存储路径（本地模式亦使用该字段记录相对路径） |
| `documents.status` | Varchar(50) | 默认 `pending` | `pending/processing/completed/failed` |
| `documents.segment_count` / `word_count` | Integer | 默认 0 | 文档统计 |
| `documents.error_message` | Text | 可空 | 失败原因 |
| `documents.processed_at` | DateTime | 可空 | 处理完成时间 |
| `segments.position` | Integer | 必填 | 文档内序号 |
| `segments.content` | Text | 必填 | 分段内容 |
| `segments.word_count` / `token_count` / `hit_count` | Integer | 默认 0 | 分段统计 |

## 5. 接口与权限码

### 5.1 本模块业务错误码

| 业务码 | 含义 | 说明 |
|--------|------|------|
| `43001` | 知识库不存在 | 既有 |
| `43002` | 不支持的文件类型（上传）/ 文档不存在（查询删除） | 既有：两类场景历史上共用该码，V2 保持原样不改（新场景不得再复用） |
| `43003` | 分段不存在 | 既有（不可用于文件大小） |
| `43004` | 文件大小超过限制（>20MB） | 新增 |
| `43005` | 文件为空 | 新增 |
| `43011` | 只有失败的文档才能重试 | 既有 |

### 5.2 接口与权限码清单

| 方法 | 路径 | 权限码 | 说明 |
|------|------|--------|------|
| GET | `/api/v1/knowledge-bases` | `knowledge:list` | 知识库分页列表 |
| GET | `/api/v1/knowledge-bases/{kb_id}` | `knowledge:list` | 知识库详情 |
| GET | `/api/v1/knowledge-bases/{kb_id}/documents` | `knowledge:list` | 文档分页列表 |
| GET | `/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/segments` | `knowledge:list` | 文档分段分页列表 |
| GET | `/api/v1/knowledge-bases/{kb_id}/segments` | `knowledge:list` | 分段分页列表（支持 `document_id` 过滤） |
| POST | `/api/v1/knowledge-bases` | `knowledge:create` | 创建知识库 |
| PUT | `/api/v1/knowledge-bases/{kb_id}` | `knowledge:update` | 更新知识库 |
| PUT | `/api/v1/knowledge-bases/{kb_id}/config` | `knowledge:update` | 更新分段/检索配置 |
| POST | `/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/retry` | `knowledge:update` | 重试失败文档 |
| PUT | `/api/v1/knowledge-bases/{kb_id}/segments/{seg_id}` | `knowledge:update` | 编辑分段 |
| DELETE | `/api/v1/knowledge-bases/{kb_id}` | `knowledge:delete` | 删除知识库 |
| DELETE | `/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}` | `knowledge:delete` | 删除文档 |
| DELETE | `/api/v1/knowledge-bases/{kb_id}/segments/{seg_id}` | `knowledge:delete` | 删除分段 |
| POST | `/api/v1/knowledge-bases/{kb_id}/documents` | `knowledge:upload` | 上传文档（multipart） |
| POST | `/api/v1/knowledge-bases/{kb_id}/retrieval-test` | `knowledge:test` | 检索测试 |

## 6. 实施任务

### Task 1: 接口权限保护

**Files:**
- Modify: `src/modules/knowledge/api.py`
- Test: `test/test_knowledge.py`
**Interfaces:**
- Consumes: `require_permission`
- Produces: 第 5 节 15 个接口的权限依赖

- [ ] **Step 1:** 按第 5 节逐一添加权限依赖，特别注意上传接口使用 `knowledge:upload`、检索测试使用 `knowledge:test`。
- [ ] **Step 2:** 核对未登录 401、已登录无权限 403。
- [ ] **Step 3:** 运行 `pytest` 无回归。

### Task 2: 上传与分段一致性校验

**Files:**
- Modify: `src/modules/knowledge/api.py`（分段列表接口补充 `document_id` 查询参数并传给 service）
- Modify: `src/modules/knowledge/service.py`、`schema.py`（如需要）
- Test: `test/test_knowledge.py`

**Interfaces:**
- Consumes: 文件上传接口、本地/MinIO 存储组件、分段处理流程
- Produces: 文件类型/空文件校验、计数一致性、失败重试清理、检索测试空结果处理

- [ ] **Step 1:** 沿用现有校验：对 `UploadFile.content_type` 做 MIME 白名单校验（pdf/doc/docx/txt/md/html/csv/xls/xlsx 对应 MIME），通过后把扩展名写入 `documents.file_type`（不额外收紧扩展名白名单，前端 `accept` 仅作提示）；不在允许范围返回业务码 `43002`；空文件返回 `43005`；单文件超过 20MB 返回 `43004`（上限在 `src/modules/knowledge/service.py` 定义模块级常量 `MAX_UPLOAD_SIZE`，默认 20MB；前端上传校验由 Task 3 在 `Detail.tsx`、`Documents.tsx` 中实现）；记录 `file_type`、`file_size` 与存储路径。
- [ ] **Step 2:** 补齐 `src/modules/knowledge/api.py` 的 `list_segments` 接口：增加可选查询参数 `document_id: int | None = Query(None)` 并传给 `service.list_segments`（service/repository 已支持），确保 `GET /api/v1/knowledge-bases/{kb_id}/segments?document_id=` 过滤生效；补充接口测试验证只返回指定文档分段。
- [ ] **Step 3:** 补齐异步文档处理流程（当前 `service.py` 中处理逻辑存在 TODO）：上传/重试 service 在完成文档记录（及重试时的旧分段清理、计数更新）后**显式 `await db.commit()`，再调用 `background_tasks.add_task(...)`**（`get_db` 的收尾 commit 发生在 background task 之后，未提交时后台独立会话看不到新文档，SQLite 还会 `database is locked`）；后台处理函数使用独立 `AsyncSessionLocal` 会话，服务层通过可注入的模块级 session factory（默认 `AsyncSessionLocal`）调度后台任务，测试可替换该工厂为临时 SQLite 会话工厂，避免经由接口测试时写入开发库（与 `rbac-plan.md` Task 10 测试隔离一致）；处理流程：状态 `pending` → 异步解析文件 → 按知识库分段策略写入 `segments` → 成功置 `completed` 并写 `processed_at`/`word_count`/`segment_count`，失败置 `failed` 并写 `error_message`；测试中直接调用后台处理函数（而非 sleep）等待完成。解析范围限于文本类格式（txt/md/html/csv）：非文本格式（pdf/doc/docx/xls/xlsx）解析分支跳过，处理后置终态 `completed` 且 `segment_count=0`、`word_count=0`（不置 `failed`、不进入可重试队列，`POST .../retry` 对其返回 `43011`）；UI 状态标签显示"已完成（未解析）"并附提示文案，避免误认为已解析成功。
- [ ] **Step 4:** 文档处理完成后同步 `documents.segment_count`、`word_count`、`processed_at` 与知识库 `segment_count`、`status`（`document_count` 已在上传时递增，此处不得重复累加；如需修正则按实际文档记录数重算 `document_count` 与 `segment_count`）。
- [ ] **Step 5:** 删除知识库/文档/分段后重算或递减对应计数；确认级联删除生效。
- [ ] **Step 6:** 重试失败文档时删除该文档旧分段、同步扣减知识库 `segment_count`（按旧分段数量）并将 `doc.segment_count` 置 0、重置状态为 `pending`，**先显式 commit 再调度后台处理**（同 Step 3）；仅 `status=failed` 可重试，非失败态返回 `43011`。
- [ ] **Step 7:** 检索测试以简单关键词/词重叠匹配实现（不引入 embedding/向量依赖）：对空库/空文档返回空数组；按 `top_k` 截取、以 `similarity_threshold` 过滤；命中结果返回来源文档与匹配分数。
- [ ] **Step 8:** 补充上传校验、`document_id` 过滤、级联计数、重试、检索测试测试用例。

### Task 3: 前端页面与权限

**Files:**
- Modify: `app/src/pages/knowledge/List.tsx`、`Create.tsx`、`Detail.tsx`、`Documents.tsx`、`Segments.tsx`、`Test.tsx`

> 菜单权限框架由 `rbac-plan.md` Task 8 统一实现，本模块不修改 `DashboardLayout.tsx`。

**Interfaces:**
- Consumes: `useAuth()`、`hasPermission`、知识库服务方法
- Produces: 第 3 节页面与第 2.2 节路由权限

- [ ] **Step 1:** 列表页按权限隐藏新建/删除按钮。
- [ ] **Step 2:** 详情/文档页按权限隐藏上传、重试、删除按钮；配置编辑需 `knowledge:update`。（以下依赖 Task 2 获批后实施：上传入口 `Detail.tsx`、`Documents.tsx` 做 20MB 大小提示校验，`accept` 属性与后端白名单对齐含 `.doc/.xls/.xlsx`。）
- [ ] **Step 3:** 分段页按权限隐藏编辑/删除；（依赖 Task 2 获批后实施）带 `document_id` 过滤查询，依赖 Task 2 Step 2 的接口参数。
- [ ] **Step 4:** 检索测试页需 `knowledge:test`，路由守卫拦截无权限访问（守卫框架由 `rbac-plan.md` Task 8 主责实现，本模块不修改 `App.tsx`/`DashboardLayout.tsx`）。
- [ ] **Step 5:** 执行 `npm.cmd run build` 与 `npm.cmd run lint` 通过。

### Task 4: 静态原型对照核对（只读）

**Files:**
- Read: `docs/ui/v5_kb.html`

> 原型文件的修改由 `ui-prototype-plan.md` Task 3 主责执行；本任务只做对照核对并反馈差异。

- [ ] **Step 1:** 对照 `ui-prototype-plan.md` Task 3 核对文档失败重试、分段编辑、检索测试空态与权限隐藏态是否已覆盖；发现差异记录给 `ui-prototype-plan.md` 执行者，不直接修改原型文件。
- [ ] **Step 2:** 浏览器打开原型核对。

## 7. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| K1（V2 必做） | 接口权限 | 15 个接口按第 5 节校验；上传/检索测试使用独立权限码 |
| K2（待确认扩展） | 上传校验 | 非法类型（43002）/空文件（43005）/超过 20MB（43004）返回业务错误；文本类上传后置 `completed` 并写入分段；非文本类（pdf/doc/docx/xls/xlsx）上传后置 `completed` 且 `segment_count=0`、不可重试；`document_count` 不重复累加 |
| K3（待确认扩展） | 计数一致 | 增删文档/分段后知识库与文档计数准确 |
| K4（待确认扩展） | 级联删除 | 删库清空文档与分段；删文档清空分段 |
| K5（待确认扩展） | 重试机制 | 仅失败文档可重试，重试清理旧分段并重新处理 |
| K6（待确认扩展） | 检索测试 | 空库返回空结果；结果含相似度、来源文档、内容片段 |
| K7（V2 必做） | 前端权限 | 菜单、路由、按钮按第 2.2 节与第 3 节控制 |

## 8. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| 异步分段处理失败或中断 | 文档长期 `processing` | 提供重试入口；异常时写 `error_message` 并置 `failed` |
| 文件存储降级本地目录 | 路径语义与 MinIO 不同 | `minio_path` 统一存相对路径，由存储组件解析 |
| 大文件分段耗时 | 请求超时 | 上传接口只保存文件并置 `pending`，处理异步执行 |
| 检索测试口径 | 有误解为需向量服务 | V2 用本地关键词/词重叠匹配实现，无外部依赖；embedding/pgvector 向量检索留待后续版本 |
