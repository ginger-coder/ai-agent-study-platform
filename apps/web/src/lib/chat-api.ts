import type {
  ChatAssistantEvent,
  ChatMessage,
  ChatModeName,
  ChatProviderName,
} from "@agent-lab/shared";
import { readServerSentEvents } from "@/lib/sse";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

export async function streamChat({
  messages,
  provider,
  mode,
  onEvent,
  signal,
}: {
  messages: ChatMessage[];
  provider: ChatProviderName;
  mode?: ChatModeName;
  onEvent: (event: ChatAssistantEvent) => void;
  signal?: AbortSignal;
}) {
  const response = await fetch(`${API_BASE_URL}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ messages, provider, mode }),
    signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(`对话请求失败，状态码 ${response.status}`);
  }

  await readServerSentEvents<ChatAssistantEvent>({
    response,
    onEvent,
  });
}
