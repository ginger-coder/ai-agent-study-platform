import type { WorkflowRequest, WorkflowStreamEvent } from "@agent-lab/shared";
import { readServerSentEvents } from "@/lib/sse";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

export async function streamWorkflowRun({
  request,
  onEvent,
  signal,
}: {
  request: WorkflowRequest;
  onEvent: (event: WorkflowStreamEvent) => void;
  signal?: AbortSignal;
}) {
  const response = await fetch(`${API_BASE_URL}/workflow/run`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(request),
    signal,
  });

  if (!response.ok) {
    throw new Error(`工作流运行失败，状态码 ${response.status}`);
  }

  await readServerSentEvents<WorkflowStreamEvent>({
    response,
    onEvent,
  });
}
