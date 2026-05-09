import { Injectable } from "@nestjs/common";

@Injectable()
export class TextSplitterService {
  split(text: string, chunkSize = 900, overlap = 140): string[] {
    const normalized = text.replace(/\s+/g, " ").trim();
    if (!normalized) {
      return [];
    }

    const chunks: string[] = [];
    let cursor = 0;

    while (cursor < normalized.length) {
      const end = Math.min(cursor + chunkSize, normalized.length);
      const chunk = normalized.slice(cursor, end).trim();

      if (chunk) {
        chunks.push(chunk);
      }

      if (end === normalized.length) {
        break;
      }

      cursor = Math.max(0, end - overlap);
    }

    return chunks;
  }
}
