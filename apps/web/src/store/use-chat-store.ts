import { create } from "zustand";
import type { ChatMessage, ChatModeName, ChatProviderName } from "@agent-lab/shared";

type ChatStore = {
  provider: ChatProviderName;
  mode: ChatModeName;
  messages: ChatMessage[];
  isStreaming: boolean;
  error: string | null;
  setProvider: (provider: ChatProviderName) => void;
  setMode: (mode: ChatModeName) => void;
  setMessages: (messages: ChatMessage[]) => void;
  updateLastAssistantMessage: (content: string) => void;
  setStreaming: (isStreaming: boolean) => void;
  setError: (error: string | null) => void;
  resetConversation: () => void;
};

const initialMessages: ChatMessage[] = [
  {
    role: "assistant",
    content:
      "我是你的 AI 学习助手。我可以自然对话、调用工具、检索知识、记住上下文，并支持工作流式任务。",
  },
];

export const useChatStore = create<ChatStore>((set) => ({
  provider: "mock",
  mode: "chat",
  messages: initialMessages,
  isStreaming: false,
  error: null,
  setProvider: (provider) => set({ provider }),
  setMode: (mode) => set({ mode }),
  setMessages: (messages) => set({ messages }),
  updateLastAssistantMessage: (content) =>
    set((state) => {
      const messages = [...state.messages];
      const lastIndex = [...messages]
        .reverse()
        .findIndex((message) => message.role === "assistant");

      if (lastIndex === -1) {
        return { messages: [...messages, { role: "assistant", content }] };
      }

      const index = messages.length - 1 - lastIndex;
      messages[index] = { ...messages[index], content };
      return { messages };
    }),
  setStreaming: (isStreaming) => set({ isStreaming }),
  setError: (error) => set({ error }),
  resetConversation: () =>
    set({ messages: initialMessages, error: null, isStreaming: false, mode: "chat" }),
}));
