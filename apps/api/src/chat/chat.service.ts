import { Injectable } from "@nestjs/common";
import type {
  ChatMessage,
  ChatProviderName,
  ChatRequest,
  ChatStreamEvent,
} from "@agent-lab/shared";
import { LangChainService } from "../ai/langchain.service";

@Injectable()
export class ChatService {
  constructor(private readonly langChainService: LangChainService) {}

  async *streamChat(request: ChatRequest): AsyncGenerator<ChatStreamEvent> {
    const messages = this.normalizeMessages(request.messages);
    const provider = this.langChainService.resolveProvider(request.provider);

    yield {
      type: "start",
      provider: provider.name,
      model: provider.model,
    };

    if (provider.name === "mock") {
      yield* this.streamMockResponse(messages);
      return;
    }

    const content = await this.langChainService.generateText({
      provider: provider.name,
      systemPrompt: this.buildSystemPrompt(provider.name),
      messages,
      temperature: 0.4,
    });

    yield* this.streamText(content);
    yield {
      type: "final",
      content,
    };
  }

  private normalizeMessages(messages: ChatMessage[]): ChatMessage[] {
    const filtered = messages.filter(
      (message) =>
        message &&
        typeof message.content === "string" &&
        message.content.trim().length > 0 &&
        (message.role === "system" || message.role === "user" || message.role === "assistant"),
    );

    if (filtered.length === 0) {
      return [
        {
          role: "user",
          content: "你好，介绍一下你自己。",
        },
      ];
    }

    return filtered;
  }

  private async *streamMockResponse(messages: ChatMessage[]): AsyncGenerator<ChatStreamEvent> {
    const content = this.buildFallbackResponse(messages, "mock");
    yield* this.streamText(content);
    yield {
      type: "final",
      content,
    };
  }

  private async *streamText(content: string): AsyncGenerator<ChatStreamEvent> {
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
  }

  private buildSystemPrompt(provider: ChatProviderName): string {
    return [
      "你是一名面向前端工程师的 AI 学习助手，回答要自然、连贯、准确。",
      "优先结合上下文，不要主动提及内部实现细节。",
      `当前模型提供方是 ${provider}，请保持简洁清晰的中文输出。`,
    ].join(" ");
  }

  private buildFallbackResponse(messages: ChatMessage[], provider: ChatProviderName): string {
    const latestUserMessage = [...messages].reverse().find((message) => message.role === "user");
    const prompt = latestUserMessage?.content ?? "你的问题";

    return [
      `当前提供方是 ${provider}，正在使用本地兜底模式。`,
      `你刚才的问题是：“${prompt}”。`,
      "本地兜底会保持简洁回复，适合没有配置 API Key 的场景。",
    ].join(" ");
  }
}
