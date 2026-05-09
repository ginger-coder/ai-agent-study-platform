import { Injectable } from "@nestjs/common";
import type { KnowledgeChunk, VectorSearchResult } from "./knowledge.types";

@Injectable()
export class VectorStoreService {
  private readonly collectionName = process.env.QDRANT_COLLECTION ?? "agent_lab_knowledge";
  private readonly chunks = new Map<string, KnowledgeChunk>();

  async upsert(chunks: KnowledgeChunk[], vectorSize: number): Promise<void> {
    for (const chunk of chunks) {
      this.chunks.set(chunk.id, chunk);
    }

    const qdrantUrl = process.env.QDRANT_URL;
    if (!qdrantUrl) {
      return;
    }

    await this.ensureCollection(qdrantUrl, vectorSize)
      .then(() => this.upsertQdrant(qdrantUrl, chunks))
      .catch(() => undefined);
  }

  async search(vector: number[], topK: number): Promise<VectorSearchResult[]> {
    const qdrantUrl = process.env.QDRANT_URL;
    if (qdrantUrl) {
      const qdrantResults = await this.searchQdrant(qdrantUrl, vector, topK).catch(() => null);
      if (qdrantResults?.length) {
        return qdrantResults;
      }
    }

    return [...this.chunks.values()]
      .map((chunk) => ({
        ...chunk,
        score: this.cosineSimilarity(vector, chunk.vector),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map((chunk) => ({
        id: chunk.id,
        documentId: chunk.documentId,
        documentTitle: chunk.documentTitle,
        sourceType: chunk.sourceType,
        sourceUri: chunk.sourceUri,
        content: chunk.content,
        score: chunk.score,
      }));
  }

  private async ensureCollection(qdrantUrl: string, vectorSize: number): Promise<void> {
    await fetch(`${qdrantUrl}/collections/${this.collectionName}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        vectors: {
          size: vectorSize,
          distance: "Cosine",
        },
      }),
    });
  }

  private async upsertQdrant(qdrantUrl: string, chunks: KnowledgeChunk[]): Promise<void> {
    await fetch(`${qdrantUrl}/collections/${this.collectionName}/points?wait=true`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        points: chunks.map((chunk) => ({
          id: chunk.id,
          vector: chunk.vector,
          payload: {
            documentId: chunk.documentId,
            documentTitle: chunk.documentTitle,
            sourceType: chunk.sourceType,
            sourceUri: chunk.sourceUri,
            content: chunk.content,
          },
        })),
      }),
    });
  }

  private async searchQdrant(
    qdrantUrl: string,
    vector: number[],
    topK: number,
  ): Promise<VectorSearchResult[]> {
    const response = await fetch(`${qdrantUrl}/collections/${this.collectionName}/points/search`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        vector,
        limit: topK,
        with_payload: true,
      }),
    });

    if (!response.ok) {
      return [];
    }

    const payload = (await response.json()) as {
      result?: Array<{
        id: string;
        score: number;
        payload?: {
          documentId?: string;
          documentTitle?: string;
          sourceType?: "pdf" | "txt" | "web";
          sourceUri?: string;
          content?: string;
        };
      }>;
    };

    return (payload.result ?? []).flatMap((item) => {
      if (!item.payload?.documentId || !item.payload.content || !item.payload.sourceType) {
        return [];
      }

      return [
        {
          id: String(item.id),
          documentId: item.payload.documentId,
          documentTitle: item.payload.documentTitle ?? "Untitled",
          sourceType: item.payload.sourceType,
          sourceUri: item.payload.sourceUri,
          content: item.payload.content,
          score: item.score,
        },
      ];
    });
  }

  private cosineSimilarity(left: number[], right: number[]): number {
    let dot = 0;
    let leftMagnitude = 0;
    let rightMagnitude = 0;

    for (let index = 0; index < Math.min(left.length, right.length); index += 1) {
      dot += left[index] * right[index];
      leftMagnitude += left[index] * left[index];
      rightMagnitude += right[index] * right[index];
    }

    if (leftMagnitude === 0 || rightMagnitude === 0) {
      return 0;
    }

    return dot / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
  }
}
