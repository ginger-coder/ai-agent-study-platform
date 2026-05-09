# AI 学习助手 Agent 平台

这是一个用于系统学习 AI Agent 开发的全栈项目。项目从基础流式聊天开始，逐步实现工具调用、RAG、Memory、多 Agent 工作流，并提供前端可视化调试界面。

目标读者是熟悉 React / Next.js / TypeScript 的前端工程师。你可以通过这个项目理解一个 Agent 平台从前端交互、后端接口、模型调用、工具执行、知识库检索到多 Agent 协作的完整链路。

## 当前能力

- 流式聊天：支持基础多轮对话和 SSE 流式输出。
- Agent 工具调用：支持 `calculatorTool`、`searchTool`、`dateTool`、`databaseTool`，并在前端展示执行过程。
- 知识库 RAG：支持上传 PDF / TXT / Markdown，支持网页导入、文本切片、Embedding、Qdrant 检索和引用展示。
- Memory：支持短期记忆、长期记忆、手动保存事实、历史对话保存。
- 多 Agent 工作流：包含 `PlannerAgent`、`ResearchAgent`、`WriterAgent`，前端可查看各阶段事件。
- LangChain.js：已实际接入 Chat、Agent、RAG、Memory、Workflow，而不是只安装依赖。
- Docker Compose：提供 PostgreSQL 和 Qdrant 本地服务。

## 技术栈

前端：

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- shadcn/ui 风格组件
- Zustand
- TanStack Query

后端：

- NestJS
- TypeScript
- REST API
- SSE 流式输出

AI / Agent：

- LangChain.js
- OpenAI API / Qwen 兼容模式
- Tool Calling
- Agent Executor
- RAG
- Memory
- Multi-Agent Workflow

数据层：

- PostgreSQL
- Prisma ORM
- Qdrant

工程化：

- pnpm workspace
- Turborepo
- Docker Compose
- ESLint
- Prettier
- GitHub Actions

## 目录结构

```text
.
├─ apps
│  ├─ api                 # NestJS 后端
│  └─ web                 # Next.js 前端
├─ packages
│  └─ shared              # 前后端共享类型
├─ docs
│  └─ langchain-overview.md
├─ prisma                 # Prisma schema
├─ docker-compose.yml
├─ pnpm-workspace.yaml
├─ turbo.json
├─ tsconfig.base.json
└─ README.md
```

## 快速开始

### 1. 安装依赖

```bash
corepack enable
pnpm install
```

### 2. 配置环境变量

复制环境变量模板：

```bash
cp .env.example .env
```

Windows PowerShell 可以使用：

```powershell
Copy-Item .env.example .env
```

核心配置：

```bash
PORT=3001
CORS_ORIGIN=http://localhost:3000
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001

DATABASE_URL=postgresql://postgres:postgres@localhost:5432/agent_lab?schema=public
QDRANT_URL=http://localhost:6333

LLM_PROVIDER=openai
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
QWEN_API_KEY=
QWEN_MODEL=qwen-plus
```

没有配置 API Key 时，项目会使用本地 mock 兜底逻辑，仍然可以完整启动和体验页面。

### 3. 启动数据库和向量数据库

```bash
docker compose up -d
```

服务端口：

- PostgreSQL: `localhost:5432`
- Qdrant HTTP: `http://localhost:6333`
- Qdrant gRPC: `localhost:6334`

### 4. 同步数据库

```bash
pnpm --filter @agent-lab/api generate
pnpm --filter @agent-lab/api prisma db push
```

如果当前环境无法直接运行第二条命令，也可以进入 `apps/api` 后执行 Prisma 命令。

### 5. 启动开发服务

```bash
pnpm dev
```

默认访问地址：

- 前端：`http://localhost:3000`
- 后端健康检查：`http://localhost:3001/health`

## 常用命令

```bash
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm format
pnpm format:check
```

单独启动：

```bash
pnpm --filter @agent-lab/web dev
pnpm --filter @agent-lab/api dev
```

## 页面说明

### Chat

统一聊天入口，支持三种模式：

- `chat`：普通流式聊天。
- `agent`：在聊天页直接调用 Agent 工具链。
- `workflow`：在聊天页直接运行多 Agent 工作流。

`agent` 和 `workflow` 模式会在聊天气泡里展示过程卡片，包括工具调用、工具结果、规划结果、研究结果和最终输出。

### Agent

独立 Agent 调试页，用于观察工具调用过程。

内置工具：

- `calculatorTool`：数学计算。
- `searchTool`：本地知识搜索或外部搜索 API。
- `dateTool`：获取当前日期和时间。
- `databaseTool`：查询 PostgreSQL 当前状态和 public 表信息。

示例输入：

```text
计算 18 * 7 + 4
今天上海时间是多少？
查一下数据库里有哪些表
搜索 Agent 工作流的核心概念
```

### Knowledge

知识库页面支持：

- 上传 PDF / TXT / Markdown。
- 导入网页 URL。
- 自动文本切片。
- 生成 Embedding。
- 写入 Qdrant。
- 根据问题检索相关片段。
- 基于检索上下文进行 RAG 问答。
- 展示引用来源。

说明：

- 普通文本 PDF 使用 `pdf-parse` 解析。
- 扫描版 PDF 暂不支持 OCR。
- Qdrant 不可用时，后端会回退到内存向量检索。

### Memory

记忆页面支持：

- 查看短期记忆。
- 查看长期记忆。
- 手动保存长期事实。
- 进行带记忆上下文的聊天。
- 将对话历史保存到 PostgreSQL。

短期上下文会经过 LangChain 的 `trimMessages` 裁剪，避免无限增长。

### Workflow

多 Agent 工作流包含三个角色：

- `PlannerAgent`：拆解任务。
- `ResearchAgent`：检索知识库和记忆，并重写检索 query。
- `WriterAgent`：整理研究结果并生成最终答案。

前端会展示这些事件：

- `workflow_started`
- `planner_plan`
- `research_result`
- `writer_draft`
- `token`
- `final`

流式输出会稳定显示在一个输出框中，不会每个 token 渲染一个新框。

## LangChain.js 接入总览

项目已经实际使用 LangChain.js，核心封装在：

```text
apps/api/src/ai/langchain.service.ts
```

已接入链路：

- `apps/api/src/chat/chat.service.ts`：聊天回复通过 LangChain prompt chain 生成。
- `apps/api/src/agent/agent.service.ts`：Agent 工具调用通过 LangChain `bindTools()` 执行。
- `apps/api/src/knowledge/knowledge.service.ts`：RAG 问答通过 `ChatPromptTemplate + ChatOpenAI + StringOutputParser` 生成。
- `apps/api/src/memory/memory.service.ts`：短期上下文裁剪和记忆注入使用 LangChain message 工具。
- `apps/api/src/workflow/agents/research.agent.ts`：工作流研究阶段使用 LangChain 重写检索 query。
- `apps/api/src/workflow/agents/writer.agent.ts`：工作流写作阶段使用 LangChain 生成最终答案。

运行规则：

- 配置 `OPENAI_API_KEY` 并设置 `LLM_PROVIDER=openai` 时，走 OpenAI。
- 配置 `QWEN_API_KEY` 并设置 `LLM_PROVIDER=qwen` 时，走 Qwen 兼容接口。
- 未配置 API Key 时，自动回退到本地 mock，保证项目可以离线运行。

更多说明见：

```text
docs/langchain-overview.md
```

## 外部搜索 API

`searchTool` 支持接入外部搜索服务。配置方式：

```bash
SEARCH_API_URL_TEMPLATE=https://api.example.com/search?q={query}
SEARCH_API_KEY=your-api-key
SEARCH_API_KEY_HEADER=Authorization
SEARCH_API_KEY_PREFIX=Bearer
SEARCH_API_TIMEOUT_MS=8000
```

要求：

- `SEARCH_API_URL_TEMPLATE` 必须包含 `{query}` 占位符。
- 未配置时，`searchTool` 会自动使用本地知识库搜索。

## 阶段回顾

### 第一阶段：项目初始化

- 创建 pnpm monorepo。
- 创建 `apps/web` Next.js 前端。
- 创建 `apps/api` NestJS 后端。
- 创建 `packages/shared` 共享类型包。
- 配置 Turborepo、ESLint、Prettier、TypeScript。

### 第二阶段：基础 AI 对话

- 实现 Chat 页面。
- 实现 `/chat` SSE 接口。
- 封装 LLM Provider。
- 支持 OpenAI / Qwen / mock。

### 第三阶段：Agent 工具调用

- 实现 Agent Executor。
- 实现四个内置工具。
- 前端展示用户输入、思考步骤、工具调用、工具入参、工具返回和最终回答。
- 后续已升级为 LangChain tool calling。

### 第四阶段：知识库 RAG

- 支持文档上传和网页导入。
- 支持 PDF / TXT / Markdown 解析。
- 支持文本切片、Embedding、Qdrant 写入和检索。
- 支持基于文档问答和引用来源展示。
- 后续已升级为 LangChain RAG prompt chain。

### 第五阶段：Memory

- 实现短期记忆。
- 实现长期记忆。
- 保存用户历史对话。
- 支持根据用户上下文生成回答。
- 后续已接入 LangChain message 管理。

### 第六阶段：多 Agent 协作

- 实现 `PlannerAgent`。
- 实现 `ResearchAgent`。
- 实现 `WriterAgent`。
- 支持工作流事件可视化。
- Research 和 Writer 阶段已接入 LangChain。

## 学习路径

建议按下面顺序阅读代码：

1. `apps/web/src/components/chat/chat-screen.tsx`
2. `apps/api/src/chat/chat.facade.ts`
3. `apps/api/src/ai/langchain.service.ts`
4. `apps/api/src/chat/chat.service.ts`
5. `apps/api/src/agent/agent.service.ts`
6. `apps/api/src/knowledge/knowledge.service.ts`
7. `apps/api/src/memory/memory.service.ts`
8. `apps/api/src/workflow/agents/research.agent.ts`
9. `apps/api/src/workflow/agents/writer.agent.ts`
10. `packages/shared/src/index.ts`

这样可以完整串起：

```text
前端交互 -> SSE 流式输出 -> LLM Provider -> LangChain -> 工具调用 -> RAG -> Memory -> 多 Agent 工作流
```

## 验收清单

- `pnpm install` 可以安装依赖。
- `docker compose up -d` 可以启动 PostgreSQL 和 Qdrant。
- `pnpm dev` 可以启动前后端。
- 用户可以在页面和 AI 对话。
- 用户可以看到 Agent 工具调用过程。
- 用户可以上传文档并基于文档问答。
- 用户可以查看和写入 Memory。
- 用户可以运行多 Agent 工作流。
- README 可以指导前端工程师完整学习 Agent 开发流程。
