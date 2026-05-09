import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { AgentRequest, AgentStreamEvent, AgentToolName } from "@agent-lab/shared";
import { BaseMessage, HumanMessage, SystemMessage, ToolMessage } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import { LangChainService } from "../ai/langchain.service";
import { CalculatorTool } from "./tools/calculator.tool";
import { DatabaseTool } from "./tools/database.tool";
import { DateTool } from "./tools/date.tool";
import { SearchTool } from "./tools/search.tool";

type PlanStep = {
  toolName: AgentToolName;
  input: Record<string, unknown>;
  reason: string;
};

@Injectable()
export class AgentService {
  constructor(
    private readonly calculatorTool: CalculatorTool,
    private readonly searchTool: SearchTool,
    private readonly dateTool: DateTool,
    private readonly databaseTool: DatabaseTool,
    private readonly langChainService: LangChainService,
  ) {}

  async *execute(request: AgentRequest): AsyncGenerator<AgentStreamEvent> {
    const input = this.normalizeInput(request.input);
    const provider = this.langChainService.resolveProvider();

    yield {
      type: "user_input",
      input,
    };

    const model = this.langChainService.createChatModel(provider.name, 0.2);
    if (!model) {
      yield* this.executeWithRules(input);
      return;
    }

    try {
      yield* this.executeWithLangChain(model, input);
    } catch {
      yield* this.executeWithRules(input);
    }
  }

  private async *executeWithLangChain(
    model: NonNullable<ReturnType<LangChainService["createChatModel"]>>,
    input: string,
  ): AsyncGenerator<AgentStreamEvent> {
    const tools = this.createLangChainTools();
    const runnable = model.bindTools(tools);
    const messages: BaseMessage[] = [
      new SystemMessage(this.buildSystemPrompt()),
      new HumanMessage(input),
    ];
    const toolResults: string[] = [];

    for (let step = 0; step < 4; step += 1) {
      const aiMessage = await runnable.invoke(messages);
      const thought = this.extractText(aiMessage.content);
      if (thought) {
        yield {
          type: "thought",
          content: thought,
        };
      }

      const toolCalls = aiMessage.tool_calls ?? [];
      messages.push(aiMessage);

      if (toolCalls.length === 0) {
        yield {
          type: "final",
          content: thought || this.composeFinalAnswer(input, toolResults),
        };
        return;
      }

      for (const call of toolCalls) {
        const toolName = this.normalizeToolName(call.name);
        const callId = call.id ?? randomUUID();
        const toolInput = this.normalizeToolInput(toolName, call.args);

        yield {
          type: "tool_call",
          toolName,
          input: toolInput,
          callId,
        };

        const output = await this.runTool(toolName, toolInput);
        toolResults.push(`${toolName}: ${output}`);

        yield {
          type: "tool_result",
          toolName,
          output,
          callId,
        };

        messages.push(
          new ToolMessage({
            content: output,
            tool_call_id: callId,
            status: "success",
          }),
        );
      }
    }

    yield {
      type: "final",
      content: this.composeFinalAnswer(input, toolResults),
    };
  }

  private createLangChainTools() {
    return [
      tool(async (input: string) => this.calculatorTool.run({ expression: input }), {
        name: "calculatorTool",
        description: "执行数学计算，输入算术表达式，例如 18 * 7 + 4",
      }),
      tool(async (input: string) => this.searchTool.run({ query: input }), {
        name: "searchTool",
        description: "检索知识、概念、资料、最新信息",
      }),
      tool(async (input: string) => this.dateTool.run({ timezone: input || "Asia/Shanghai" }), {
        name: "dateTool",
        description: "获取当前日期和时间，输入时区字符串",
      }),
      tool(async (input: string) => this.databaseTool.run({ query: input }), {
        name: "databaseTool",
        description: "查询数据库状态、会话、消息和表信息",
      }),
    ];
  }

  private async *executeWithRules(input: string): AsyncGenerator<AgentStreamEvent> {
    const plan = this.buildPlan(input);

    yield {
      type: "thought",
      content: `我会把这个请求拆成 ${plan.length} 步，并调用最少但足够的工具。`,
    };

    const toolResults: string[] = [];

    for (const step of plan) {
      yield {
        type: "thought",
        content: `我应该使用 ${step.toolName}，原因是：${step.reason}`,
      };

      const callId = randomUUID();
      yield {
        type: "tool_call",
        toolName: step.toolName,
        input: step.input,
        callId,
      };

      const output = await this.runTool(step.toolName, step.input);
      toolResults.push(`${step.toolName}: ${output}`);

      yield {
        type: "tool_result",
        toolName: step.toolName,
        output,
        callId,
      };
    }

    yield {
      type: "thought",
      content: "我已经拿到足够的信息，可以整理成简洁答案。",
    };

    yield {
      type: "final",
      content: this.composeFinalAnswer(input, toolResults),
    };
  }

  private normalizeInput(input: string): string {
    const trimmed = input.trim();
    return trimmed.length > 0 ? trimmed : "解释一下这个智能体是怎么工作的。";
  }

  private buildSystemPrompt(): string {
    return [
      "你是一个中文智能体执行器。",
      "你可以调用 calculatorTool、searchTool、dateTool、databaseTool。",
      "优先用工具解决问题，最后用简洁中文总结结果。",
      "如果需要工具，先说明思考，再调用工具，再给出最终回答。",
    ].join(" ");
  }

  private normalizeToolName(name: string): AgentToolName {
    if (
      name === "calculatorTool" ||
      name === "searchTool" ||
      name === "dateTool" ||
      name === "databaseTool"
    ) {
      return name;
    }

    return "searchTool";
  }

  private normalizeToolInput(toolName: AgentToolName, args: unknown): Record<string, unknown> {
    if (!args || typeof args !== "object") {
      return {};
    }

    const record = args as Record<string, unknown>;

    switch (toolName) {
      case "calculatorTool":
        return {
          expression: this.readString(record.expression) ?? this.readString(record.input) ?? "",
        };
      case "dateTool":
        return {
          timezone: this.readString(record.timezone) ?? "Asia/Shanghai",
        };
      case "databaseTool":
        return {
          query: this.readString(record.query) ?? this.readString(record.input) ?? "",
        };
      case "searchTool":
      default:
        return {
          query: this.readString(record.query) ?? this.readString(record.input) ?? "",
        };
    }
  }

  private async runTool(toolName: AgentToolName, input: Record<string, unknown>): Promise<string> {
    switch (toolName) {
      case "calculatorTool":
        return this.calculatorTool.run({ expression: String(input.expression ?? "") });
      case "searchTool":
        return this.searchTool.run({ query: String(input.query ?? "") });
      case "dateTool":
        return this.dateTool.run({ timezone: this.readString(input.timezone) ?? "Asia/Shanghai" });
      case "databaseTool":
        return this.databaseTool.run({ query: String(input.query ?? "") });
      default:
        return "不支持的工具。";
    }
  }

  private composeFinalAnswer(input: string, toolResults: string[]): string {
    return [
      `用户请求：${input}`,
      "工具执行摘要：",
      ...toolResults.map((result) => `- ${result}`),
      "智能体已经把思考过程、工具调用和最终总结串起来了。",
    ].join("\n");
  }

  private buildPlan(input: string): PlanStep[] {
    const lower = input.toLowerCase();
    const plan: PlanStep[] = [];

    const expression = this.extractExpression(input);
    if (expression) {
      plan.push({
        toolName: "calculatorTool",
        input: { expression },
        reason: "请求里包含明确的算术表达式。",
      });
    }

    if (
      this.matchesAny(lower, [
        "today",
        "date",
        "time",
        "now",
        "weekday",
        "今天",
        "日期",
        "时间",
        "现在",
        "星期",
        "几号",
      ])
    ) {
      plan.push({
        toolName: "dateTool",
        input: { timezone: "Asia/Shanghai" },
        reason: "请求在询问当前日期或时间。",
      });
    }

    if (
      this.matchesAny(lower, [
        "database",
        "db",
        "table",
        "conversation",
        "message",
        "history",
        "数据库",
        "表",
        "记录",
        "会话",
        "消息",
        "历史",
      ])
    ) {
      plan.push({
        toolName: "databaseTool",
        input: { query: input },
        reason: "请求涉及数据库信息。",
      });
    }

    if (
      this.matchesAny(lower, [
        "search",
        "lookup",
        "find",
        "latest",
        "agent",
        "rag",
        "memory",
        "workflow",
        "搜索",
        "查找",
        "检索",
        "资料",
        "概念",
        "最新",
        "工作流",
        "记忆",
        "智能体",
      ])
    ) {
      plan.push({
        toolName: "searchTool",
        input: { query: input },
        reason: "请求更适合先做一次知识检索。",
      });
    }

    if (plan.length === 0) {
      plan.push({
        toolName: "searchTool",
        input: { query: input },
        reason: "没有找到更明确的工具信号，先做通用检索。",
      });
    }

    return plan;
  }

  private matchesAny(input: string, terms: string[]): boolean {
    return terms.some((term) => input.includes(term));
  }

  private extractExpression(input: string): string | null {
    const match = input.match(/(\d+(?:\s*[+\-*/]\s*\d+)+(?:\s*[+\-*/]\s*\d+)*)/);
    if (match?.[1]) {
      return match[1];
    }

    if (
      /\bcalculate\b|\bcompute\b|\bmath\b|\bresult\b/i.test(input) ||
      /计算|算一下|求值|算出/.test(input)
    ) {
      const fallback = input
        .match(/[\d\s+\-*/().]+/g)
        ?.join("")
        .trim();
      if (fallback && /[0-9]/.test(fallback)) {
        return fallback;
      }
    }

    return null;
  }

  private extractText(content: unknown): string {
    if (typeof content === "string") {
      return content.trim();
    }

    if (Array.isArray(content)) {
      return content
        .map((item) =>
          typeof item === "object" && item && "text" in item
            ? String((item as { text?: unknown }).text ?? "")
            : "",
        )
        .join("")
        .trim();
    }

    return "";
  }

  private readString(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
  }
}
