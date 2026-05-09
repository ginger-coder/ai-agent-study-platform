import type {
  ApiEnvelope,
  KnowledgeDocument,
  KnowledgeQueryRequest,
  KnowledgeQueryStreamEvent,
  KnowledgeUploadResponse,
  KnowledgeWebRequest,
} from "@agent-lab/shared";
import { readServerSentEvents } from "@/lib/sse";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

export async function listKnowledgeDocuments(): Promise<KnowledgeDocument[]> {
  const response = await fetch(`${API_BASE_URL}/knowledge/documents`);
  if (!response.ok) {
    throw new Error(`获取文档列表失败，状态码 ${response.status}`);
  }

  const payload = (await response.json()) as ApiEnvelope<KnowledgeDocument[]>;
  return payload.data;
}

export async function uploadKnowledgeFile(file: File): Promise<KnowledgeUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/knowledge/upload`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`上传失败，状态码 ${response.status}`);
  }

  return (await response.json()) as KnowledgeUploadResponse;
}

export async function importKnowledgeWebPage(
  request: KnowledgeWebRequest,
): Promise<KnowledgeUploadResponse> {
  const response = await fetch(`${API_BASE_URL}/knowledge/web`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error(`网页导入失败，状态码 ${response.status}`);
  }

  return (await response.json()) as KnowledgeUploadResponse;
}

export async function streamKnowledgeQuery({
  request,
  onEvent,
  signal,
}: {
  request: KnowledgeQueryRequest;
  onEvent: (event: KnowledgeQueryStreamEvent) => void;
  signal?: AbortSignal;
}) {
  const response = await fetch(`${API_BASE_URL}/knowledge/query`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(request),
    signal,
  });

  if (!response.ok) {
    throw new Error(`知识库查询失败，状态码 ${response.status}`);
  }

  await readServerSentEvents<KnowledgeQueryStreamEvent>({
    response,
    onEvent,
  });
}
