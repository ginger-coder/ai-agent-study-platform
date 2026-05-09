import { Injectable } from "@nestjs/common";
import type {
  KnowledgeChunkReference,
  MemoryItem,
  WorkflowRequest,
  WorkflowResearchFinding,
  WorkflowStreamEvent,
} from "@agent-lab/shared";
import { KnowledgeService } from "../knowledge/knowledge.service";
import { MemoryService } from "../memory/memory.service";
import { PlannerAgent } from "./agents/planner.agent";
import { ResearchAgent } from "./agents/research.agent";
import { WriterAgent } from "./agents/writer.agent";

@Injectable()
export class WorkflowService {
  constructor(
    private readonly plannerAgent: PlannerAgent,
    private readonly researchAgent: ResearchAgent,
    private readonly writerAgent: WriterAgent,
    private readonly knowledgeService: KnowledgeService,
    private readonly memoryService: MemoryService,
  ) {}

  async *run(request: WorkflowRequest): AsyncGenerator<WorkflowStreamEvent> {
    const goal = this.normalizeGoal(request.goal);
    const userId = this.normalizeUserId(request.userId);
    const provider = request.provider ?? "mock";
    const knowledgeTopK = Math.max(1, Math.min(request.knowledgeTopK ?? 4, 8));

    if (!goal) {
      yield {
        type: "error",
        stage: "workflow",
        message: "目标是必填项。",
      };
      return;
    }

    yield {
      type: "workflow_started",
      goal,
      provider,
      userId,
    };

    const plan = this.plannerAgent.plan(goal);
    yield {
      type: "planner_plan",
      goal,
      summary: this.plannerAgent.summarize(goal, plan),
      plan,
    };

    const researchFindings: WorkflowResearchFinding[] = [];
    const knowledgeSources: KnowledgeChunkReference[] = [];
    const memoryFacts: MemoryItem[] = [];

    for (const step of plan.filter((item) => item.owner === "research")) {
      const researchResult = await this.researchAgent.researchStep({
        goal,
        step,
        userId,
        knowledgeTopK,
        provider,
        knowledgeService: this.knowledgeService,
        memoryService: this.memoryService,
      });

      researchFindings.push(...researchResult.findings);
      knowledgeSources.push(...researchResult.sources);
      memoryFacts.push(...researchResult.memoryFacts);

      yield {
        type: "research_result",
        stepId: step.id,
        query: researchResult.query,
        findings: researchResult.findings,
        sources: researchResult.sources,
        memoryFacts: researchResult.memoryFacts,
      };
    }

    const uniqueResearchFindings = this.uniqueById(researchFindings);
    const uniqueSources = this.uniqueById(knowledgeSources);
    const uniqueMemoryFacts = this.uniqueById(memoryFacts);

    const draft = this.writerAgent.createDraft({
      goal,
      plan,
      findings: uniqueResearchFindings,
      sources: uniqueSources,
      memoryFacts: uniqueMemoryFacts,
    });

    yield {
      type: "writer_draft",
      draft,
    };

    const finalContent = await this.writerAgent.generateFinal({
      goal,
      plan,
      findings: uniqueResearchFindings,
      sources: uniqueSources,
      memoryFacts: uniqueMemoryFacts,
      provider,
    });

    yield* this.streamText(finalContent || draft);

    yield {
      type: "final",
      content: finalContent || draft,
      plan,
      findings: uniqueResearchFindings,
      sources: uniqueSources,
      memoryFacts: uniqueMemoryFacts,
    };
  }

  private normalizeGoal(goal?: string): string {
    return goal?.trim() ?? "";
  }

  private normalizeUserId(userId?: string): string {
    return userId?.trim() || "local-user";
  }

  private async *streamText(content: string): AsyncGenerator<WorkflowStreamEvent> {
    const segments = content.split(/(\s+)/).filter((segment) => segment.length > 0);
    let accumulated = "";

    for (const segment of segments) {
      accumulated += segment;
      yield {
        type: "token",
        delta: segment,
        content: accumulated,
      };
      await new Promise((resolve) => setTimeout(resolve, 12));
    }
  }

  private uniqueById<T extends { id: string }>(items: T[]): T[] {
    const seen = new Set<string>();
    return items.filter((item) => {
      if (seen.has(item.id)) {
        return false;
      }

      seen.add(item.id);
      return true;
    });
  }
}
