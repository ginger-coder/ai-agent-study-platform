import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type {
  ChatMessage,
  ChatProviderName,
  MemoryChatStreamEvent,
  MemoryConversation,
  MemoryItem,
  MemorySnapshot,
} from "@agent-lab/shared";
import { BaseMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";
import { trimMessages } from "@langchain/core/messages";
import { LangChainService } from "../ai/langchain.service";

type StoredConversation = MemoryConversation & {
  messages: ChatMessage[];
};

const DEFAULT_USER_ID = "local-user";
const SHORT_TERM_LIMIT = 10;
const LONG_TERM_LIMIT = 30;
const MEMORY_TOKEN_LIMIT = 4000;

@Injectable()
export class MemoryService {
  private readonly shortTerm = new Map<string, ChatMessage[]>();
  private readonly longTerm = new Map<string, MemoryItem[]>();
  private readonly conversations = new Map<string, StoredConversation>();

  constructor(private readonly langChainService: LangChainService) {}

  getSnapshot(userId = DEFAULT_USER_ID): MemorySnapshot {
    return {
      userId,
      shortTerm: this.shortTerm.get(userId) ?? [],
      longTerm: this.longTerm.get(userId) ?? [],
      conversations: [...this.conversations.values()]
        .filter((conversation) => conversation.userId === userId)
        .map((conversation) => ({
          id: conversation.id,
          userId: conversation.userId,
          title: conversation.title,
          messageCount: conversation.messageCount,
          updatedAt: conversation.updatedAt,
        }))
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    };
  }

  addManualFact(content: string, userId = DEFAULT_USER_ID): MemoryItem {
    return this.addLongTermMemory(userId, content, "manual");
  }

  async *chat({
    message,
    provider,
    userId = DEFAULT_USER_ID,
    conversationId,
  }: {
    message: string;
    provider?: ChatProviderName;
    userId?: string;
    conversationId?: string;
  }): AsyncGenerator<MemoryChatStreamEvent> {
    const normalizedMessage = message.trim();
    if (!normalizedMessage) {
      yield {
        type: "error",
        message: "消息是必填项。",
      };
      return;
    }

    const conversation = this.getOrCreateConversation(userId, normalizedMessage, conversationId);
    const shortTerm = this.shortTerm.get(userId) ?? [];
    const longTerm = this.longTerm.get(userId) ?? [];
    const trimmedShortTerm = await this.trimShortTerm(shortTerm);
    const memoryContext = this.buildMemoryContext(trimmedShortTerm, longTerm);

    yield {
      type: "memory_context",
      shortTerm: trimmedShortTerm,
      longTerm,
    };

    const model = this.langChainService.createChatModel(provider, 0.4);
    let finalContent = "";

    if (!model) {
      finalContent = this.buildLocalMemoryAnswer(normalizedMessage, trimmedShortTerm, longTerm);
      yield* this.streamText(finalContent);
    } else {
      const answer = await this.langChainService.generateText({
        provider,
        systemPrompt: this.buildSystemPrompt(),
        messages: [
          {
            role: "system",
            content: memoryContext,
          },
          ...trimmedShortTerm,
          {
            role: "user",
            content: normalizedMessage,
          },
        ],
        temperature: 0.4,
      });

      finalContent =
        answer.trim() || this.buildLocalMemoryAnswer(normalizedMessage, trimmedShortTerm, longTerm);
      yield* this.streamText(finalContent);
    }

    const createdMemoryItems = this.extractLongTermMemories(normalizedMessage, userId);
    this.appendConversationMessage(conversation.id, { role: "user", content: normalizedMessage });
    this.appendConversationMessage(conversation.id, { role: "assistant", content: finalContent });
    this.appendShortTerm(userId, { role: "user", content: normalizedMessage });
    this.appendShortTerm(userId, { role: "assistant", content: finalContent });
    this.persistConversation(conversation.id).catch(() => undefined);

    yield {
      type: "saved",
      conversationId: conversation.id,
      memoryItems: createdMemoryItems,
    };

    yield {
      type: "final",
      content: finalContent,
      conversationId: conversation.id,
      memoryItems: createdMemoryItems,
    };
  }

  private async trimShortTerm(shortTerm: ChatMessage[]): Promise<ChatMessage[]> {
    if (shortTerm.length === 0) {
      return [];
    }

    const messages: BaseMessage[] = shortTerm.map((message) =>
      message.role === "user"
        ? new HumanMessage(message.content)
        : new SystemMessage(message.content),
    );

    const trimmed = await trimMessages(messages, {
      maxTokens: MEMORY_TOKEN_LIMIT,
      tokenCounter: (messagesToCount) =>
        messagesToCount.reduce(
          (sum, item) => sum + this.estimateTokenCount(String(item.content ?? "")),
          0,
        ),
      strategy: "last",
      includeSystem: true,
      allowPartial: true,
    });

    return trimmed.map((message) => ({
      role:
        message.type === "system" ? "system" : message.type === "assistant" ? "assistant" : "user",
      content: String(message.content ?? ""),
    }));
  }

  private buildSystemPrompt(): string {
    return [
      "你是一个具备记忆能力的学习助手。",
      "回答要自然、连贯、简洁。",
      "优先结合短期对话和长期记忆，不要重复整段记忆内容。",
      "如果用户的问题和记忆有关，可以主动使用相关事实。",
    ].join(" ");
  }

  private buildMemoryContext(shortTerm: ChatMessage[], longTerm: MemoryItem[]): string {
    return [
      "可用记忆仅供参考，不要机械复述。",
      "短期记忆：",
      shortTerm.map((message) => `${message.role}: ${message.content}`).join("\n") || "无",
      "长期记忆：",
      longTerm.map((item) => `- ${item.content}`).join("\n") || "无",
    ].join("\n");
  }

  private getOrCreateConversation(
    userId: string,
    firstMessage: string,
    conversationId?: string,
  ): StoredConversation {
    if (conversationId && this.conversations.has(conversationId)) {
      return this.conversations.get(conversationId)!;
    }

    const now = new Date().toISOString();
    const conversation: StoredConversation = {
      id: conversationId ?? randomUUID(),
      userId,
      title: firstMessage.slice(0, 48) || "新对话",
      messageCount: 0,
      updatedAt: now,
      messages: [],
    };

    this.conversations.set(conversation.id, conversation);
    return conversation;
  }

  private appendConversationMessage(conversationId: string, message: ChatMessage): void {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) {
      return;
    }

    conversation.messages.push(message);
    conversation.messageCount = conversation.messages.length;
    conversation.updatedAt = new Date().toISOString();
  }

  private appendShortTerm(userId: string, message: ChatMessage): void {
    const current = this.shortTerm.get(userId) ?? [];
    this.shortTerm.set(userId, [...current, message].slice(-SHORT_TERM_LIMIT));
  }

  private extractLongTermMemories(message: string, userId: string): MemoryItem[] {
    const candidates = message
      .split(/[.!?。！？\n]/)
      .map((part) => part.trim())
      .filter(Boolean)
      .filter((part) =>
        /remember|my name is|i am|i like|i prefer|我是|我叫|记住|喜欢|偏好|我的/.test(
          part.toLowerCase(),
        ),
      );

    return candidates.map((candidate) => this.addLongTermMemory(userId, candidate, "chat"));
  }

  private addLongTermMemory(
    userId: string,
    content: string,
    source: MemoryItem["source"],
  ): MemoryItem {
    const item: MemoryItem = {
      id: randomUUID(),
      userId,
      scope: "long_term",
      content: content.trim(),
      source,
      createdAt: new Date().toISOString(),
    };

    const current = this.longTerm.get(userId) ?? [];
    const deduped = current.filter((memory) => memory.content !== item.content);
    this.longTerm.set(userId, [...deduped, item].slice(-LONG_TERM_LIMIT));
    return item;
  }

  private buildLocalMemoryAnswer(
    userMessage: string,
    shortTerm: ChatMessage[],
    longTerm: MemoryItem[],
  ): string {
    const rememberedFacts = longTerm.map((item) => item.content);
    const recentContext = shortTerm
      .slice(-4)
      .map((message) => `${message.role}: ${message.content}`);

    return [
      `你说的是：${userMessage}`,
      rememberedFacts.length
        ? `可用的长期记忆：${rememberedFacts.join(" | ")}`
        : "当前还没有长期记忆。",
      recentContext.length ? `最近上下文：${recentContext.join(" | ")}` : "当前还没有短期上下文。",
      "我已经保存了这轮内容，后续会复用相关上下文。",
    ].join("\n");
  }

  private async *streamText(content: string): AsyncGenerator<MemoryChatStreamEvent> {
    const segments = content.split(/(\s+)/).filter((segment) => segment.length > 0);
    let accumulated = "";

    for (const segment of segments) {
      accumulated += segment;
      yield {
        type: "token",
        delta: segment,
        content: accumulated,
      };
      await new Promise((resolve) => setTimeout(resolve, 12));
    }
  }

  private async persistConversation(conversationId: string): Promise<void> {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) {
      return;
    }

    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();

    try {
      await prisma.conversation.upsert({
        where: {
          id: conversation.id,
        },
        update: {
          title: conversation.title,
        },
        create: {
          id: conversation.id,
          title: conversation.title,
        },
      });

      const existingCount = await prisma.message.count({
        where: {
          conversationId: conversation.id,
        },
      });

      const unsavedMessages = conversation.messages.slice(existingCount);
      for (const message of unsavedMessages) {
        await prisma.message.create({
          data: {
            conversationId: conversation.id,
            role: message.role,
            content: message.content,
          },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  }

  private estimateTokenCount(text: string): number {
    return Math.max(1, Math.ceil(text.length / 4));
  }
}
