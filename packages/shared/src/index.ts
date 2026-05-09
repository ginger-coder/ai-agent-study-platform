export const appConfig = {
  name: "AI 学习助手 Agent 平台",
  shortName: "Agent 实验室",
  version: "0.1.0",
} as const;

export type HealthStatus = {
  service: "api";
  status: "ok";
  timestamp: string;
};

export type ApiEnvelope<T> = {
  data: T;
  traceId?: string;
};

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type ChatProviderName = "openai" | "qwen" | "mock";

export type ChatModeName = "chat" | "agent" | "workflow";

export type ChatRequest = {
  messages: ChatMessage[];
  provider?: ChatProviderName;
  mode?: ChatModeName;
};

export type ChatStreamEvent =
  | {
      type: "start";
      provider: ChatProviderName;
      model: string;
    }
  | {
      type: "token";
      delta: string;
      content: string;
    }
  | {
      type: "final";
      content: string;
    }
  | {
      type: "error";
      message: string;
    };

export type ChatProcessStreamEvent =
  | {
      type: "process";
      source: "agent";
      stage: "input" | "thought" | "tool_call" | "tool_result" | "final";
      title: string;
      content: string;
      toolName?: AgentToolName;
      callId?: string;
      input?: Record<string, unknown>;
    }
  | {
      type: "process";
      source: "workflow";
      stage: "started" | "planner_plan" | "research_result" | "writer_draft" | "final";
      title: string;
      content: string;
      goal?: string;
      plan?: WorkflowPlanStep[];
      stepId?: string;
      query?: string;
      findings?: WorkflowResearchFinding[];
      sources?: KnowledgeChunkReference[];
      memoryFacts?: MemoryItem[];
    };

export type ChatAssistantEvent = ChatStreamEvent | ChatProcessStreamEvent;

export type AgentToolName = "calculatorTool" | "searchTool" | "dateTool" | "databaseTool";

export type AgentRequest = {
  input: string;
};

export type AgentStreamEvent =
  | {
      type: "user_input";
      input: string;
    }
  | {
      type: "thought";
      content: string;
    }
  | {
      type: "tool_call";
      toolName: AgentToolName;
      input: Record<string, unknown>;
      callId: string;
    }
  | {
      type: "tool_result";
      toolName: AgentToolName;
      output: string;
      callId: string;
    }
  | {
      type: "final";
      content: string;
    }
  | {
      type: "error";
      message: string;
    };

export type KnowledgeSourceType = "pdf" | "txt" | "web";

export type KnowledgeDocument = {
  id: string;
  title: string;
  sourceType: KnowledgeSourceType;
  sourceUri?: string;
  chunkCount: number;
  createdAt: string;
};

export type KnowledgeChunkReference = {
  id: string;
  documentId: string;
  documentTitle: string;
  sourceType: KnowledgeSourceType;
  sourceUri?: string;
  content: string;
  score: number;
};

export type KnowledgeUploadResponse = {
  document: KnowledgeDocument;
};

export type KnowledgeWebRequest = {
  url: string;
};

export type KnowledgeQueryRequest = {
  question: string;
  topK?: number;
  provider?: ChatProviderName;
};

export type KnowledgeQueryStreamEvent =
  | {
      type: "retrieval";
      query: string;
      sources: KnowledgeChunkReference[];
    }
  | {
      type: "context";
      content: string;
    }
  | {
      type: "token";
      delta: string;
      content: string;
    }
  | {
      type: "final";
      content: string;
      sources: KnowledgeChunkReference[];
    }
  | {
      type: "error";
      message: string;
    };

export type MemoryScope = "short_term" | "long_term";

export type MemoryItem = {
  id: string;
  userId: string;
  scope: MemoryScope;
  content: string;
  source: "chat" | "manual";
  createdAt: string;
};

export type MemoryConversation = {
  id: string;
  userId: string;
  title: string;
  messageCount: number;
  updatedAt: string;
};

export type MemorySnapshot = {
  userId: string;
  shortTerm: ChatMessage[];
  longTerm: MemoryItem[];
  conversations: MemoryConversation[];
};

export type MemoryChatRequest = {
  userId?: string;
  conversationId?: string;
  message: string;
  provider?: ChatProviderName;
};

export type MemoryFactRequest = {
  userId?: string;
  content: string;
};

export type MemoryChatStreamEvent =
  | {
      type: "memory_context";
      shortTerm: ChatMessage[];
      longTerm: MemoryItem[];
    }
  | {
      type: "token";
      delta: string;
      content: string;
    }
  | {
      type: "saved";
      conversationId: string;
      memoryItems: MemoryItem[];
    }
  | {
      type: "final";
      content: string;
      conversationId: string;
      memoryItems: MemoryItem[];
    }
  | {
      type: "error";
      message: string;
    };

export type WorkflowAgentName = "planner" | "research" | "writer";

export type WorkflowPlanStep = {
  id: string;
  title: string;
  description: string;
  owner: WorkflowAgentName;
};

export type WorkflowResearchFinding = {
  id: string;
  source: "knowledge" | "memory";
  title: string;
  content: string;
  score?: number;
  sourceUri?: string;
};

export type WorkflowRequest = {
  goal: string;
  userId?: string;
  provider?: ChatProviderName;
  knowledgeTopK?: number;
};

export type WorkflowStreamEvent =
  | {
      type: "workflow_started";
      goal: string;
      provider: ChatProviderName;
      userId: string;
    }
  | {
      type: "planner_plan";
      goal: string;
      summary: string;
      plan: WorkflowPlanStep[];
    }
  | {
      type: "research_result";
      stepId: string;
      query: string;
      findings: WorkflowResearchFinding[];
      sources: KnowledgeChunkReference[];
      memoryFacts: MemoryItem[];
    }
  | {
      type: "writer_draft";
      draft: string;
    }
  | {
      type: "token";
      delta: string;
      content: string;
    }
  | {
      type: "final";
      content: string;
      plan: WorkflowPlanStep[];
      findings: WorkflowResearchFinding[];
      sources: KnowledgeChunkReference[];
      memoryFacts: MemoryItem[];
    }
  | {
      type: "error";
      stage: "workflow" | WorkflowAgentName;
      message: string;
    };
