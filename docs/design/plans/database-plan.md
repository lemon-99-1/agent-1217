# 辰光Agent平台 数据库设计计划书

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 给出辰光Agent平台数据库的概念模型（类图）与物理模型（ER 图），统一字段、约束、索引与迁移/种子规范。

**Architecture:** 后端使用 SQLAlchemy 2.0 声明式异步 ORM，所有模型继承 `src/core/base_model.py:BaseModel`（自增 `id` + `created_at` + `updated_at`）；本地 SQLite、生产 MySQL 双兼容；V2 无表结构变更，仅调整 `init_data.py` 权限种子，并包含 SQLite 外键连接配置（`PRAGMA foreign_keys=ON`）与 `Prompt.versions` 关系 cascade 配置（见 Task 2）。

**Tech Stack:** SQLAlchemy 2.0（`Mapped` / `mapped_column`）、Alembic、aiosqlite（本地）、asyncmy（MySQL）。

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第 6、9 节；`docs/PROJECT_SPEC.md` 第三节、第五节。

## Global Constraints

- 所有实体表统一包含：`id`（BigInteger，SQLite 通过 `with_variant(Integer, "sqlite")` 自增）、`created_at`（`server_default=now()`）、`updated_at`（`server_default=now()`、`onupdate=now()`）；关联表 `user_roles`、`role_permissions` 仅含复合主键两列，无 `id` 与时间戳。
- 表名使用小写下划线复数；外键统一 `BigInteger`；关联表使用复合主键天然防重。
- 外键删除策略：`user_roles`、`role_permissions`、`prompt_versions`、`agent_versions`、`documents`、`segments` 为 `CASCADE`；`agents.model_id → models.id` 为 `SET NULL`；`models.provider_id → model_providers.id` 为 `CASCADE`。
- 权限相关表在 V2 **不做任何结构变更**；`users.is_superuser` 字段已存在，仅开始参与授权判断。
- 初始数据 `init_data.py` 必须幂等（详见 `rbac-plan.md` 第 8 节）。
- 本计划书只做设计，不包含任何实现代码。

## Review Focus

- **删除级联**：删除知识库应级联删除文档与分段；删除模型只置空 `agents.model_id`，不能误删 Agent；删除 Prompt 时 `BaseRepository.delete_by_id` 走批量 `delete(Prompt)` SQL，不触发 ORM 关系 cascade——需启用 SQLite 外键约束由数据库 `ON DELETE CASCADE` 删除版本，并为 `Prompt.versions` 配置 `cascade="all, delete-orphan"` 作为 ORM 对象删除路径的补充（避免 ORM 先置空 NOT NULL 外键报 `IntegrityError`）。
- **唯一约束冲突**：`users.username`、`users.email`、`roles.code`、`permissions.code`、`models.model_id`、`tools.name` 均有唯一约束，写入重复值应返回业务错误而非 500。
- **SQLite 与 MySQL 行为差异**：`Numeric`/`Float`、`JSON`、自增主键在两端行为需一致；`created_at` 由数据库默认值维护，`updated_at` 的 `onupdate` 为 SQLAlchemy ORM 维护。
- **JSON 字段空值**：`config`、`variables`、`tags`、`function_definition` 均允许 NULL，服务层需兼容 `None`。
- **SQLite 外键级联**：本地 SQLite 默认不启用外键约束，`ON DELETE CASCADE` / `SET NULL` 需在连接建立时启用 `PRAGMA foreign_keys=ON`，或在服务层显式执行级联清理，否则本地删除不会触发级联。
- **种子幂等**：重复执行 `init_data.py` 不得重复插入权限或覆盖管理员已手工调整的角色绑定。

---

## 1. 数据库设计总览

- 逻辑分组：**系统认证与授权（5 张表）**、**模型与供应商（2 张表）**、**Prompt（2 张表）**、**知识库（3 张表）**、**工具（1 张表）**、**Agent（2 张表）**，共 15 张表。
- 关联关系：用户与角色 M:N；角色与权限 M:N；供应商与模型 1:N；模型与 Agent 1:N（可空）；Prompt 与版本 1:N；知识库与文档 1:N；文档与分段 1:N（分段同时冗余 `knowledge_base_id` 便于按库查询）；Agent 与版本 1:N。
- V2 不新增表、不新增字段；`/api/v1/users/me` 新增字段均由现有表聚合而来。

## 2. 概念模型（类图）

```mermaid
classDiagram
    class User {
        +id
        +username
        +email
        +hashed_password
        +is_active
        +is_superuser
        +last_login
        +roles: Role[]
        +has_permission(code) bool
    }
    class Role {
        +id
        +code
        +name
        +description
        +permissions: Permission[]
    }
    class Permission {
        +id
        +code
        +name
        +description
    }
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
        +capabilities
        +context_length
        +status
        +input_price
        +output_price
        +currency
        +is_default
        +description
    }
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

    User "1" --> "*" Role : 拥有(user_roles)
    Role "1" --> "*" Permission : 授予(role_permissions)
    ModelProvider "1" --> "*" LLMModel : 提供
    LLMModel "0..1" --> "*" Agent : 被引用
    Prompt "1" --> "*" PromptVersion : 版本
    KnowledgeBase "1" --> "*" Document : 包含
    Document "1" --> "*" Segment : 切分
    KnowledgeBase "1" --> "*" Segment : 冗余归属
    Agent "1" --> "*" AgentVersion : 版本
```

## 3. 物理模型（ER 图）

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : "拥有"
    ROLES ||--o{ USER_ROLES : "分配给"
    ROLES ||--o{ ROLE_PERMISSIONS : "绑定"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "被授予"
    MODEL_PROVIDERS ||--o{ MODELS : "提供"
    MODELS |o--o{ AGENTS : "被引用(SET NULL)"
    PROMPTS ||--o{ PROMPT_VERSIONS : "包含"
    KNOWLEDGE_BASES ||--o{ DOCUMENTS : "包含"
    DOCUMENTS ||--o{ SEGMENTS : "切分为"
    KNOWLEDGE_BASES ||--o{ SEGMENTS : "冗余归属"
    AGENTS ||--o{ AGENT_VERSIONS : "包含"

    USERS {
        bigint id PK
        varchar username UK "50, 索引"
        varchar email UK "100, 索引"
        varchar hashed_password "255"
        boolean is_active "默认 true"
        boolean is_superuser "默认 false"
        datetime last_login "可空"
        datetime created_at
        datetime updated_at
    }
    ROLES {
        bigint id PK
        varchar code UK "100"
        varchar name "100"
        varchar description "200, 可空"
        datetime created_at
        datetime updated_at
    }
    PERMISSIONS {
        bigint id PK
        varchar code UK "100"
        varchar name "100"
        varchar description "200, 可空"
        datetime created_at
        datetime updated_at
    }
    USER_ROLES {
        bigint user_id PK,FK "users.id CASCADE"
        bigint role_id PK,FK "roles.id CASCADE"
    }
    ROLE_PERMISSIONS {
        bigint role_id PK,FK "roles.id CASCADE"
        bigint permission_id PK,FK "permissions.id CASCADE"
    }
    MODEL_PROVIDERS {
        bigint id PK
        varchar name "100"
        varchar type "50: openai/anthropic/aliyun/azure/local/custom"
        varchar status "50, 默认 disconnected"
        varchar endpoint "500"
        text api_key "可空, ORM注释标注加密存储，当前实际明文"
        varchar description "500, 可空"
        datetime created_at
        datetime updated_at
    }
    MODELS {
        bigint id PK
        varchar name "100"
        varchar model_id UK "100"
        bigint provider_id FK "model_providers.id CASCADE"
        varchar capabilities "500, 可空, 逗号分隔"
        int context_length "默认 4096"
        varchar status "50, 默认 available"
        decimal input_price "10,6, 默认 0"
        decimal output_price "10,6, 默认 0"
        varchar currency "10, 默认 USD"
        boolean is_default "默认 false"
        text description "可空"
        datetime created_at
        datetime updated_at
    }
    PROMPTS {
        bigint id PK
        varchar name "200"
        varchar description "500, 可空"
        varchar category "50, 默认 general"
        json tags "可空, 数组"
        text content
        json variables "可空, 数组"
        varchar version "50, 默认 v0.1"
        varchar status "50, 默认 draft"
        varchar created_by "100, 可空"
        datetime created_at
        datetime updated_at
    }
    PROMPT_VERSIONS {
        bigint id PK
        bigint prompt_id FK "prompts.id CASCADE"
        varchar version "50"
        text content
        varchar changelog "500, 可空"
        boolean is_current "默认 false"
        varchar published_by "100, 可空"
        datetime published_at "可空"
        datetime created_at
        datetime updated_at
    }
    KNOWLEDGE_BASES {
        bigint id PK
        varchar name "200"
        varchar description "500, 可空"
        varchar status "50, 默认 empty"
        int document_count "默认 0"
        int segment_count "默认 0"
        varchar embedding_model "100, 默认 text-embedding-ada-002"
        varchar chunk_method "20, 默认 fixed"
        int chunk_size "默认 500"
        int chunk_overlap "默认 50"
        varchar retrieval_strategy "20, 默认 hybrid"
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
        varchar status "50, 默认 pending"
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
        int position
        text content
        int word_count "默认 0"
        int token_count "默认 0"
        int hit_count "默认 0"
        datetime created_at
        datetime updated_at
    }
    TOOLS {
        bigint id PK
        varchar name UK "200"
        text description "可空"
        varchar type "50: builtin/http_api/custom_function"
        varchar status "50, 默认 disabled"
        json config "可空"
        json function_definition "可空"
        int call_count_7d "默认 0"
        decimal success_rate "5,2, 默认 0"
        int avg_latency "默认 0"
        varchar created_by "100, 可空"
        datetime created_at
        datetime updated_at
    }
    AGENTS {
        bigint id PK
        varchar name "200"
        text description "可空"
        varchar type "50: conversation/tool/analysis/creative/workflow"
        varchar status "50, 默认 draft"
        bigint model_id FK "models.id SET NULL, 可空"
        json config "可空"
        decimal success_rate "5,2, 默认 0"
        int call_count_7d "默认 0"
        varchar version "50, 默认 v0.1"
        varchar created_by "100, 可空"
        datetime created_at
        datetime updated_at
    }
    AGENT_VERSIONS {
        bigint id PK
        bigint agent_id FK "agents.id CASCADE"
        varchar version "50"
        json config "可空"
        varchar changelog "500, 可空"
        boolean is_current "默认 false"
        varchar published_by "100, 可空"
        datetime published_at "可空"
        datetime created_at
        datetime updated_at
    }
```

> 说明：User、Role、Permission 类图中的关联通过 `user_roles`、`role_permissions` 两张关联表落地；ER 图中用不同实体名（单数类名 / 复数表名）区分概念与物理模型。

## 4. 数据字典（模块归属与关键约束）

| 表名 | 所属模块 | 主键 | 唯一约束 / 索引 | 关键外键 | V2 变更 |
|------|---------|------|----------------|---------|---------|
| `users` | RBAC | `id` | `username` 唯一 + 索引；`email` 唯一 + 索引 | — | 无结构变更，`is_superuser` 参与授权 |
| `roles` | RBAC | `id` | `code` 唯一 | — | 无 |
| `permissions` | RBAC | `id` | `code` 唯一 | — | 无，种子数据补全细粒度权限码 |
| `user_roles` | RBAC | `(user_id, role_id)` | 复合主键防重 | `user_id→users.id` CASCADE；`role_id→roles.id` CASCADE | 无 |
| `role_permissions` | RBAC | `(role_id, permission_id)` | 复合主键防重 | `role_id→roles.id` CASCADE；`permission_id→permissions.id` CASCADE | 无 |
| `model_providers` | 供应商 | `id` | — | — | 无 |
| `models` | 模型 | `id` | `model_id` 唯一 | `provider_id→model_providers.id` CASCADE | 无 |
| `prompts` | Prompt | `id` | — | — | 无 |
| `prompt_versions` | Prompt | `id` | — | `prompt_id→prompts.id` CASCADE | 无 |
| `knowledge_bases` | 知识库 | `id` | — | — | 无 |
| `documents` | 知识库 | `id` | — | `knowledge_base_id→knowledge_bases.id` CASCADE | 无 |
| `segments` | 知识库 | `id` | — | `knowledge_base_id→knowledge_bases.id` CASCADE；`document_id→documents.id` CASCADE | 无 |
| `tools` | 工具 | `id` | `name` 唯一 | — | 无 |
| `agents` | Agent | `id` | — | `model_id→models.id` SET NULL（可空） | 无 |
| `agent_versions` | Agent | `id` | — | `agent_id→agents.id` CASCADE | 无 |

### 4.1 JSON 字段结构约定（服务层校验，数据库存 JSON）

| 表.字段 | 结构摘要 |
|---------|---------|
| `prompts.tags` | 字符串数组 |
| `prompts.variables` | 对象数组：`name`、`type`（string/number/boolean/text）、`description`、`default_value`（string 或 null，与 `PromptVariableSchema` 一致）、`required` |
| `tools.config` | 按 `type` 不同：HTTP API 的地址/方法/请求头/参数映射，或自定义函数配置 |
| `tools.function_definition` | OpenAI Function Calling 格式对象（name、description、parameters） |
| `agents.config` | 模型参数、系统提示词、RAG 检索配置、工具列表、欢迎语/建议问题/超时等高级配置 |
| `agent_versions.config` | `agents.config` 的结构快照 |

## 5. 迁移与种子规范

- **模型注册**：`alembic/env.py` 需导入所有模块 `model.py`，`src/main.py` 启动时亦需确保模型被加载后再建表/迁移。
- **迁移命令**：`alembic revision --autogenerate -m "描述"` → `alembic upgrade head`；本地损坏时由 `bootstrap_db.py` 备份并重建。
- **种子脚本**：`init_data.py` 负责角色、权限、管理员与演示数据；V2 调整后：权限码与 `admin` 角色新权限绑定始终执行且幂等，其余演示数据保持"已存在则跳过"。
- **老库升级**：只补齐缺失权限码，并把本次新插入的权限码绑定到 `admin` 角色；已被管理员回收的权限不重新授予，`operator` 已有绑定不改动。
- **SQLite 外键约束**：`src/infra/database.py` 建立 SQLite 连接时启用 `PRAGMA foreign_keys=ON`（或等价事件监听），确保本地开发下 `CASCADE` / `SET NULL` 与 MySQL 行为一致。

## 6. 实施任务

### Task 1: 数据库设计文档化

**Files:**
- Create: `docs/design/plans/database-plan.md`

**Interfaces:**
- Consumes: `src/core/base_model.py`、`src/modules/*/model.py`
- Produces: 全局概念模型类图、物理 ER 图、数据字典

- [ ] **Step 1:** 逐模块核对 ORM 模型字段、类型、默认值、外键与删除策略，写入第 2–4 节。
- [ ] **Step 2:** 核对 Mermaid 类图与 ER 图实体、关系基数与字段完整性，确保 15 张表全部覆盖。
- [ ] **Step 3:** 检查 V2 约束：明确无表结构变更，仅 `init_data.py` 数据调整。
- [ ] **Step 4:** 复核各模块计划书中的局部类图/ER 图与本文件一致。

### Task 2: SQLite 外键约束启用与 Prompt 级联（待需求方确认扩展项，跨模块前置；获批后执行）

**Files:**
- Modify: `src/infra/database.py`
- Modify: `src/modules/prompt/model.py`（为 `Prompt.versions` 关系补充 `cascade="all, delete-orphan"`，不改变表结构）
- Test: `test/test_database_fk.py`

**Interfaces:**
- Consumes: SQLite 异步引擎连接事件（`connect` 事件执行 `PRAGMA foreign_keys=ON`）；ORM 关系 cascade 配置
- Produces: 本地 SQLite 下 `CASCADE` / `SET NULL` 与 MySQL 行为一致；删除 Prompt 时其版本被正确级联删除

- [ ] **Step 1:** 在 `src/infra/database.py` 为 SQLite 异步引擎的 `engine.sync_engine` 注册 `connect` 事件，连接建立时执行 `PRAGMA foreign_keys=ON`；MySQL 不受影响。
- [ ] **Step 2:** 为 `src/modules/prompt/model.py` 中 `Prompt.versions` 增加 `cascade="all, delete-orphan"` 以覆盖 ORM 对象删除路径；`passive_deletes=True` 仅作为可选优化，且仅在数据库外键级联已启用时使用；`PromptService.delete_prompt` 当前走 `BaseRepository.delete_by_id` 批量删除，依赖数据库 `ON DELETE CASCADE` 删除版本；**首选路径**为在 Service 中显式先删除该 Prompt 的版本再删主表（测试断言删除后版本数为 0、无 `IntegrityError`），数据库外键级联作为兜底。该改动仅涉及 ORM 关系配置，不改表结构。
- [ ] **Step 3:** 新增测试（使用临时 SQLite 测试库 + 注册与 `src/infra/database.py` 相同的 `PRAGMA foreign_keys=ON` 连接事件，不写入开发库 `./chenguang.db`）：删除知识库级联删除文档与分段；删除供应商级联删除模型且 Agent `model_id` 置空；通过 PromptService/Repository 删除路径验证 Prompt 及其版本均被删除且无 `IntegrityError`（不要仅用裸 SQL 验证）。
- [ ] **Step 4:** 运行 `pytest test/test_database_fk.py -v` 全部通过。

## 7. 验收标准

| 编号 | 验收项 | 预期结果 |
|------|--------|---------|
| D1 | 概念模型 | 类图覆盖全部业务实体及 M:N、1:N 关系 |
| D2 | 物理模型 | ER 图覆盖全部 15 张表，含主键、外键、唯一约束与关键字段 |
| D3 | 一致性 | 表名、字段名、外键策略与 `src/modules/*/model.py` 完全一致 |
| D4 | V2 范围 | 明确 V2 无表结构变更；权限种子策略与 PRD 7.5 一致 |
| D5 | 双库兼容 | 字段类型满足 SQLite 本地开发与 MySQL 生产使用 |

## 8. 风险与待确认

| 风险 | 影响 | 应对 |
|------|------|------|
| 老库中已有通配权限记录（如 `agent:*`） | 新版种子只写细粒度权限码后，老库角色绑定语义不一致 | 保留通配匹配；admin 角色自动补绑新细粒度权限；不删除通配记录 |
| `segments` 冗余 `knowledge_base_id` 与 `document_id` 不一致 | 按库查询结果错乱 | 服务层写入时以文档所属库为准，保持两字段一致 |
| SQLite 未启用外键约束 | 本地开发删除不触发 CASCADE / SET NULL | 在数据库引擎连接时启用 `PRAGMA foreign_keys=ON`，并在测试中验证级联行为 |
| SQLite 下 `ALTER TABLE` 能力有限 | 未来迁移可能受限 | 后续变更优先通过重建表/`bootstrap_db.py` 处理；V2 无结构变更 |
