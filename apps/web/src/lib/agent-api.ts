import type { AgentRequest, AgentStreamEvent } from "@agent-lab/shared";
import { readServerSentEvents } from "@/lib/sse";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

export async function streamAgentExecution({
  input,
  onEvent,
  signal,
}: {
  input: AgentRequest["input"];
  onEvent: (event: AgentStreamEvent) => void;
  signal?: AbortSignal;
}) {
  const response = await fetch(`${API_BASE_URL}/agent/execute`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ input }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`agent请求失败，状态码 ${response.status}`);
  }

  await readServerSentEvents<AgentStreamEvent>({
    response,
    onEvent,
  });
}
