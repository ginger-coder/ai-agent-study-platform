import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";

const VECTOR_SIZE = 384;

@Injectable()
export class EmbeddingService {
  readonly size = VECTOR_SIZE;

  async embed(text: string): Promise<number[]> {
    const apiKey = process.env.OPENAI_API_KEY;

    if (apiKey) {
      const vector = await this.embedWithOpenAi(text, apiKey).catch(() => null);
      if (vector) {
        return vector;
      }
    }

    return this.embedLocally(text);
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    const vectors: number[][] = [];
    for (const text of texts) {
      vectors.push(await this.embed(text));
    }
    return vectors;
  }

  private async embedWithOpenAi(text: string, apiKey: string): Promise<number[] | null> {
    const baseUrl = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
    const model = process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small";
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/embeddings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: text.slice(0, 8000),
        dimensions: VECTOR_SIZE,
      }),
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      data?: Array<{ embedding?: number[] }>;
    };

    return payload.data?.[0]?.embedding ?? null;
  }

  private embedLocally(text: string): number[] {
    const vector = new Array<number>(VECTOR_SIZE).fill(0);
    const tokens = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

    for (const token of tokens) {
      const hash = createHash("sha256").update(token).digest();
      const index = hash.readUInt16BE(0) % VECTOR_SIZE;
      const sign = hash[2] % 2 === 0 ? 1 : -1;
      vector[index] += sign * Math.log(1 + token.length);
    }

    return this.normalize(vector);
  }

  private normalize(vector: number[]): number[] {
    const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    if (magnitude === 0) {
      return vector;
    }
    return vector.map((value) => value / magnitude);
  }
}
