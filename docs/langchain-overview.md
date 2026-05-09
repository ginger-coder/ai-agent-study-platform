# LangChain.js 接入总览

这个项目已经把 LangChain.js 真正用在了核心链路里，不只是装了依赖。

## 已接入的部分

- `apps/api/src/chat/chat.service.ts`：聊天生成
- `apps/api/src/agent/agent.service.ts`：工具调用
- `apps/api/src/knowledge/knowledge.service.ts`：RAG 问答
- `apps/api/src/memory/memory.service.ts`：短期上下文裁剪与记忆注入
- `apps/api/src/workflow/agents/research.agent.ts`：检索 query 重写
- `apps/api/src/workflow/agents/writer.agent.ts`：最终答案写作
- `apps/api/src/ai/langchain.service.ts`：统一封装 provider、模型和 prompt

## 运行方式

1. 配置 `OPENAI_API_KEY` 或 `QWEN_API_KEY`
2. 选择 `LLM_PROVIDER=openai` 或 `LLM_PROVIDER=qwen`
3. 启动 `pnpm dev`

如果没有配置 API Key，系统会自动退回到本地 mock 逻辑，页面和接口仍然可以正常跑。

## 学习顺序

如果你想顺着项目学 LangChain.js，建议按下面顺序看：

1. `apps/api/src/ai/langchain.service.ts`
2. `apps/api/src/chat/chat.service.ts`
3. `apps/api/src/agent/agent.service.ts`
4. `apps/api/src/knowledge/knowledge.service.ts`
5. `apps/api/src/memory/memory.service.ts`
6. `apps/api/src/workflow/agents/research.agent.ts`
7. `apps/api/src/workflow/agents/writer.agent.ts`
