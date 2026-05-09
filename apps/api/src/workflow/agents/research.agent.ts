import { Injectable } from "@nestjs/common";
import type {
  ChatProviderName,
  KnowledgeChunkReference,
  MemoryItem,
  WorkflowPlanStep,
  WorkflowResearchFinding,
} from "@agent-lab/shared";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { LangChainService } from "../../ai/langchain.service";
import { KnowledgeService } from "../../knowledge/knowledge.service";
import { MemoryService } from "../../memory/memory.service";

export type ResearchStepContext = {
  goal: string;
  step: WorkflowPlanStep;
  userId: string;
  knowledgeTopK: number;
  provider?: ChatProviderName;
  knowledgeService: KnowledgeService;
  memoryService: MemoryService;
};

export type ResearchStepResult = {
  query: string;
  findings: WorkflowResearchFinding[];
  sources: KnowledgeChunkReference[];
  memoryFacts: MemoryItem[];
};

@Injectable()
export class ResearchAgent {
  constructor(private readonly langChainService: LangChainService) {}

  async researchStep(context: ResearchStepContext): Promise<ResearchStepResult> {
    const query = await this.buildQuery(context.goal, context.step.description, context.provider);
    const sources = await context.knowledgeService.search(query, context.knowledgeTopK);
    const memorySnapshot = context.memoryService.getSnapshot(context.userId);
    const memoryFacts = this.pickRelevantMemoryFacts(context.goal, memorySnapshot.longTerm);

    const findings: WorkflowResearchFinding[] = [
      ...sources.map((source) => ({
        id: `knowledge-${source.id}`,
        source: "knowledge" as const,
        title: source.documentTitle,
        content: source.content,
        score: source.score,
        sourceUri: source.sourceUri,
      })),
      ...memoryFacts.map((fact) => ({
        id: `memory-${fact.id}`,
        source: "memory" as const,
        title: "记忆",
        content: fact.content,
      })),
    ];

    return {
      query,
      findings,
      sources,
      memoryFacts,
    };
  }

  private async buildQuery(
    goal: string,
    stepDescription: string,
    provider?: ChatProviderName,
  ): Promise<string> {
    const fallback = [goal, stepDescription].filter(Boolean).join(" - ");
    if ((provider ?? "mock") === "mock") {
      return fallback;
    }

    const model = this.langChainService.createChatModel(provider, 0.1);
    if (!model) {
      return fallback;
    }

    const prompt = ChatPromptTemplate.fromMessages([
      [
        "system",
        [
          "你是一个检索查询重写器。",
          "把用户目标和工作步骤压缩成简短、精准、适合知识库检索的中文查询。",
          "只输出查询文本，不要解释。",
        ].join(" "),
      ],
      ["human", ["目标：{goal}", "步骤：{stepDescription}", "请生成检索查询。"].join("\n")],
    ]);

    const chain = prompt.pipe(model).pipe(new StringOutputParser());

    try {
      const query = await chain.invoke({ goal, stepDescription });
      return typeof query === "string" && query.trim().length > 0 ? query.trim() : fallback;
    } catch {
      return fallback;
    }
  }

  private pickRelevantMemoryFacts(goal: string, memoryFacts: MemoryItem[]): MemoryItem[] {
    if (memoryFacts.length === 0) {
      return [];
    }

    const keywords = this.extractKeywords(goal);
    const filtered = memoryFacts.filter((fact) =>
      keywords.some((keyword) => fact.content.toLowerCase().includes(keyword)),
    );

    return filtered.length > 0 ? filtered : memoryFacts.slice(-3);
  }

  private extractKeywords(goal: string): string[] {
    return [...new Set(goal.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])].filter(
      (word) => word.length > 3,
    );
  }
}
