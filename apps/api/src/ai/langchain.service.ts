import { Injectable } from "@nestjs/common";
import type { ChatMessage, ChatProviderName } from "@agent-lab/shared";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { ChatOpenAI } from "@langchain/openai";

type ProviderConfig = {
  name: ChatProviderName;
  model: string;
  apiKey?: string;
  baseUrl: string;
};

type GenerateTextInput = {
  provider?: ChatProviderName;
  systemPrompt: string;
  messages: ChatMessage[];
  temperature?: number;
};

@Injectable()
export class LangChainService {
  resolveProvider(preferred?: ChatProviderName): ProviderConfig {
    const provider = preferred ?? (process.env.LLM_PROVIDER as ChatProviderName) ?? "mock";

    if (provider === "qwen") {
      return {
        name: "qwen",
        model: process.env.QWEN_MODEL ?? "qwen-plus",
        apiKey: process.env.QWEN_API_KEY,
        baseUrl: process.env.QWEN_BASE_URL ?? "https://dashscope.aliyuncs.com/compatible-mode/v1",
      };
    }

    if (provider === "openai") {
      return {
        name: "openai",
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        apiKey: process.env.OPENAI_API_KEY,
        baseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
      };
    }

    return {
      name: "mock",
      model: "mock-chat",
      baseUrl: "",
    };
  }

  createChatModel(provider?: ChatProviderName, temperature = 0.4): ChatOpenAI | null {
    const resolved = this.resolveProvider(provider);

    if (resolved.name === "mock" || !resolved.apiKey) {
      return null;
    }

    return new ChatOpenAI({
      model: resolved.model,
      apiKey: resolved.apiKey,
      configuration: {
        baseURL: resolved.baseUrl,
      },
      temperature,
    });
  }

  async generateText(input: GenerateTextInput): Promise<string> {
    const provider = this.resolveProvider(input.provider);

    if (provider.name === "mock" || !provider.apiKey) {
      return this.buildFallbackResponse(input.messages, provider.name);
    }

    const prompt = ChatPromptTemplate.fromMessages([
      ["system", input.systemPrompt],
      ["human", "{conversation}"],
    ]);

    const model = new ChatOpenAI({
      model: provider.model,
      apiKey: provider.apiKey,
      configuration: {
        baseURL: provider.baseUrl,
      },
      temperature: input.temperature ?? 0.4,
    });

    const chain = prompt.pipe(model).pipe(new StringOutputParser());
    const conversation = this.formatConversation(input.messages);

    try {
      const content = await chain.invoke({ conversation });
      const text = typeof content === "string" ? content.trim() : "";
      return text.length > 0 ? text : this.buildFallbackResponse(input.messages, provider.name);
    } catch {
      return this.buildFallbackResponse(input.messages, provider.name);
    }
  }

  private formatConversation(messages: ChatMessage[]): string {
    return messages
      .map((message, index) => {
        const role =
          message.role === "system" ? "系统" : message.role === "assistant" ? "助手" : "用户";
        return `${index + 1}. ${role}：${message.content}`;
      })
      .join("\n");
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
