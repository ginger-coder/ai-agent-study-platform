import { Injectable } from "@nestjs/common";
import type {
  AgentStreamEvent,
  ChatAssistantEvent,
  ChatMessage,
  ChatRequest,
  WorkflowStreamEvent,
} from "@agent-lab/shared";
import { AgentService } from "../agent/agent.service";
import { WorkflowService } from "../workflow/workflow.service";
import { ChatService } from "./chat.service";

@Injectable()
export class ChatFacadeService {
  constructor(
    private readonly chatService: ChatService,
    private readonly agentService: AgentService,
    private readonly workflowService: WorkflowService,
  ) {}

  async *streamChat(request: ChatRequest): AsyncGenerator<ChatAssistantEvent> {
    const mode = request.mode ?? "chat";

    if (mode === "agent") {
      yield* this.runAgentMode(request.messages);
      return;
    }

    if (mode === "workflow") {
      yield* this.runWorkflowMode(request.messages, request.provider);
      return;
    }

    yield* this.chatService.streamChat(request);
  }

  private async *runAgentMode(messages: ChatMessage[]): AsyncGenerator<ChatAssistantEvent> {
    const input = this.getLatestUserMessage(messages);
    let finalAnswer = "";

    yield {
      type: "process",
      source: "agent",
      stage: "input",
      title: "用户输入",
      content: input,
    };

    for await (const event of this.agentService.execute({ input })) {
      yield this.describeAgentEvent(event);
      if (event.type === "final") {
        finalAnswer = event.content;
      }
    }

    yield* this.streamNarrative(finalAnswer || "The agent finished without a final answer.");
  }

  private async *runWorkflowMode(
    messages: ChatMessage[],
    provider?: ChatRequest["provider"],
  ): AsyncGenerator<ChatAssistantEvent> {
    const goal = this.getLatestUserMessage(messages);
    let finalAnswer = "";

    yield {
      type: "process",
      source: "workflow",
      stage: "started",
      title: "工作流已开始",
      content: goal,
      goal,
    };

    for await (const event of this.workflowService.run({
      goal,
      provider,
      userId: "local-user",
    })) {
      yield this.describeWorkflowEvent(event);
      if (event.type === "final") {
        finalAnswer = event.content;
      }
    }

    yield* this.streamNarrative(finalAnswer || "The workflow finished without a final answer.");
  }

  private describeAgentEvent(event: AgentStreamEvent): ChatAssistantEvent {
    switch (event.type) {
      case "user_input":
        return {
          type: "process",
          source: "agent",
          stage: "input",
          title: "用户输入",
          content: event.input,
        };
      case "thought":
        return {
          type: "process",
          source: "agent",
          stage: "thought",
          title: "Agent 思考",
          content: event.content,
        };
      case "tool_call":
        return {
          type: "process",
          source: "agent",
          stage: "tool_call",
          title: `调用 ${event.toolName}`,
          content: JSON.stringify(event.input, null, 2),
          toolName: event.toolName,
          callId: event.callId,
          input: event.input,
        };
      case "tool_result":
        return {
          type: "process",
          source: "agent",
          stage: "tool_result",
          title: `${event.toolName} 结果`,
          content: event.output,
          toolName: event.toolName,
          callId: event.callId,
        };
      case "final":
        return {
          type: "process",
          source: "agent",
          stage: "final",
          title: "最终归纳",
          content: "最终答案已准备好。",
        };
      case "error":
        return {
          type: "error",
          message: event.message,
        };
      default:
        return {
          type: "error",
          message: "未知的 Agent 事件。",
        };
    }
  }

  private describeWorkflowEvent(event: WorkflowStreamEvent): ChatAssistantEvent {
    switch (event.type) {
      case "workflow_started":
        return {
          type: "process",
          source: "workflow",
          stage: "started",
          title: "工作流已开始",
          content: event.goal,
          goal: event.goal,
        };
      case "planner_plan":
        return {
          type: "process",
          source: "workflow",
          stage: "planner_plan",
          title: "规划 Agent",
          content: event.summary,
          goal: event.goal,
          plan: event.plan,
        };
      case "research_result":
        return {
          type: "process",
          source: "workflow",
          stage: "research_result",
          title: "研究 Agent",
          content: event.query,
          stepId: event.stepId,
          query: event.query,
          findings: event.findings,
          sources: event.sources,
          memoryFacts: event.memoryFacts,
        };
      case "writer_draft":
        return {
          type: "process",
          source: "workflow",
          stage: "writer_draft",
          title: "写作 Agent",
          content: event.draft,
        };
      case "token":
        return {
          type: "token",
          delta: event.delta,
          content: event.content,
        };
      case "final":
        return {
          type: "process",
          source: "workflow",
          stage: "final",
          title: "最终归纳",
          content: "最终答案已准备好。",
        };
      case "error":
        return {
          type: "error",
          message: event.message,
        };
      default:
        return {
          type: "error",
          message: "未知的工作流事件。",
        };
    }
  }

  private async *streamNarrative(content: string): AsyncGenerator<ChatAssistantEvent> {
    const segments = content.split(/(\s+)/).filter((segment) => segment.length > 0);
    let accumulated = "";

    for (const segment of segments) {
      accumulated += segment;
      yield {
        type: "token",
        delta: segment,
        content: accumulated,
      };
      await new Promise((resolve) => setTimeout(resolve, 14));
    }

    yield {
      type: "final",
      content,
    };
  }

  private getLatestUserMessage(messages: ChatMessage[]): string {
    const latest = [...messages].reverse().find((message) => message.role === "user");
    return latest?.content.trim() || "Explain how the assistant works.";
  }
}
