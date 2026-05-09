import { Injectable } from "@nestjs/common";

export type SearchInput = {
  query: string;
};

const knowledgeBase = [
  {
    title: "Agent 执行器",
    summary: "Agent 执行器会在循环中协调推理、工具选择和结果综合。",
  },
  {
    title: "工具调用",
    summary: "工具调用让模型或执行器选择算术、搜索或数据访问这类结构化动作。",
  },
  {
    title: "RAG",
    summary: "检索增强生成会在回答前把检索到的知识注入提示词。",
  },
  {
    title: "记忆",
    summary: "短期记忆保存当前会话上下文，长期记忆保存持久的用户偏好。",
  },
  {
    title: "工作流",
    summary: "多 Agent 工作流会把规划、研究和写作拆成不同职责。",
  },
] as const;

@Injectable()
export class SearchTool {
  async run(input: SearchInput): Promise<string> {
    const query = input.query.trim();
    if (!query) {
      throw new Error("搜索查询是必填项。");
    }

    const externalResult = await this.runExternalSearch(query);
    if (externalResult) {
      return externalResult;
    }

    return this.runLocalSearch(query);
  }

  private runLocalSearch(query: string): string {
    const normalizedQuery = query.toLowerCase();
    const matches = knowledgeBase
      .map((item) => {
        const haystack = `${item.title} ${item.summary}`.toLowerCase();
        const score = normalizedQuery
          .split(/\s+/)
          .filter(Boolean)
          .reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);

        return { ...item, score };
      })
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 3);

    if (matches.length === 0) {
      return `没有找到与“${query}”高度匹配的本地结果。`;
    }

    return matches.map((item, index) => `${index + 1}. ${item.title}: ${item.summary}`).join("\n");
  }

  private async runExternalSearch(query: string): Promise<string | null> {
    const apiKey = process.env.SEARCH_API_KEY?.trim();
    const urlTemplate = process.env.SEARCH_API_URL_TEMPLATE?.trim();

    if (!apiKey || !urlTemplate) {
      return null;
    }

    const apiKeyHeader = process.env.SEARCH_API_KEY_HEADER?.trim() || "Authorization";
    const apiKeyPrefix = process.env.SEARCH_API_KEY_PREFIX?.trim();
    const requestUrl = urlTemplate.replaceAll("{query}", encodeURIComponent(query));
    const controller = new AbortController();
    const timeoutMs = Number(process.env.SEARCH_API_TIMEOUT_MS ?? 8000);
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(requestUrl, {
        method: "GET",
        headers: {
          Accept: "application/json",
          [apiKeyHeader]: apiKeyPrefix ? `${apiKeyPrefix} ${apiKey}` : apiKey,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        return null;
      }

      const payload = (await response.json()) as Record<string, unknown>;
      const items = this.extractResults(payload).slice(0, 3);

      if (items.length === 0) {
        return null;
      }

      return [
        `“${query}” 的外部搜索结果：`,
        ...items.map(
          (item, index) =>
            `${index + 1}. ${item.title}${item.url ? ` (${item.url})` : ""} - ${item.summary}`,
        ),
      ].join("\n");
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  private extractResults(
    payload: Record<string, unknown>,
  ): Array<{ title: string; summary: string; url?: string }> {
    const candidates = [
      payload.web && typeof payload.web === "object"
        ? (payload.web as Record<string, unknown>).results
        : undefined,
      payload.results,
      payload.organic_results,
      payload.items,
    ];

    for (const candidate of candidates) {
      if (!Array.isArray(candidate)) {
        continue;
      }

      const items = candidate
        .map((entry) => this.normalizeResult(entry))
        .filter((item): item is { title: string; summary: string; url?: string } => item !== null);

      if (items.length > 0) {
        return items;
      }
    }

    return [];
  }

  private normalizeResult(entry: unknown): { title: string; summary: string; url?: string } | null {
    if (!entry || typeof entry !== "object") {
      return null;
    }

    const item = entry as Record<string, unknown>;
    const title = this.readString(item.title) ?? this.readString(item.name);
    const summary =
      this.readString(item.description) ??
      this.readString(item.snippet) ??
      this.readString(item.content);
    const url = this.readString(item.url) ?? this.readString(item.link);

    if (!title || !summary) {
      return null;
    }

    return {
      title,
      summary,
      url: url || undefined,
    };
  }

  private readString(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
  }
}
