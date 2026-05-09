import type {
  ApiEnvelope,
  MemoryChatRequest,
  MemoryChatStreamEvent,
  MemoryFactRequest,
  MemoryItem,
  MemorySnapshot,
} from "@agent-lab/shared";
import { readServerSentEvents } from "@/lib/sse";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

export async function getMemorySnapshot(userId = "local-user"): Promise<MemorySnapshot> {
  const response = await fetch(
    `${API_BASE_URL}/memory/snapshot?userId=${encodeURIComponent(userId)}`,
  );
  if (!response.ok) {
    throw new Error(`获取记忆快照失败，状态码 ${response.status}`);
  }

  const payload = (await response.json()) as ApiEnvelope<MemorySnapshot>;
  return payload.data;
}

export async function addMemoryFact(request: MemoryFactRequest): Promise<MemoryItem> {
  const response = await fetch(`${API_BASE_URL}/memory/facts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error(`新增记忆事实失败，状态码 ${response.status}`);
  }

  const payload = (await response.json()) as ApiEnvelope<MemoryItem>;
  return payload.data;
}

export async function streamMemoryChat({
  request,
  onEvent,
  signal,
}: {
  request: MemoryChatRequest;
  onEvent: (event: MemoryChatStreamEvent) => void;
  signal?: AbortSignal;
}) {
  const response = await fetch(`${API_BASE_URL}/memory/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(request),
    signal,
  });

  if (!response.ok) {
    throw new Error(`记忆对话失败，状态码 ${response.status}`);
  }

  await readServerSentEvents<MemoryChatStreamEvent>({
    response,
    onEvent,
  });
}
