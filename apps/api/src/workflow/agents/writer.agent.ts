import { Injectable } from "@nestjs/common";
import type {
  ChatProviderName,
  KnowledgeChunkReference,
  MemoryItem,
  WorkflowPlanStep,
  WorkflowResearchFinding,
} from "@agent-lab/shared";
import { LangChainService } from "../../ai/langchain.service";

type WriterContext = {
  goal: string;
  plan: WorkflowPlanStep[];
  findings: WorkflowResearchFinding[];
  sources: KnowledgeChunkReference[];
  memoryFacts: MemoryItem[];
};

type StreamFinalContext = WriterContext & {
  provider: ChatProviderName;
};

@Injectable()
export class WriterAgent {
  constructor(private readonly langChainService: LangChainService) {}

  createDraft(context: WriterContext): string {
    const planLines = context.plan.map(
      (step, index) => `${index + 1}. ${step.title}: ${step.description}`,
    );
    const knowledgeLines = context.findings
      .filter((finding) => finding.source === "knowledge")
      .slice(0, 6)
      .map((finding, index) => `${index + 1}. ${finding.title} - ${finding.content}`);
    const memoryLines = context.memoryFacts.map((item) => `- ${item.content}`);
    const sourceLines = context.sources.map(
      (source, index) =>
        `${index + 1}. ${source.documentTitle}${source.sourceUri ? ` (${source.sourceUri})` : ""}`,
    );

    return [
      `目标：${context.goal}`,
      "规划：",
      ...planLines,
      "知识依据：",
      ...(knowledgeLines.length ? knowledgeLines : ["- 没有找到知识片段。"]),
      "来源：",
      ...(sourceLines.length ? sourceLines : ["- 没有索引到匹配的文档。"]),
      "记忆上下文：",
      ...(memoryLines.length ? memoryLines : ["- 没有长期记忆匹配这个目标。"]),
    ].join("\n");
  }

  async generateFinal(context: StreamFinalContext): Promise<string> {
    if (context.provider === "mock") {
      return this.composeLocalAnswer(context);
    }

    const finalContent = await this.langChainService.generateText({
      provider: context.provider,
      systemPrompt: [
        "你是多 Agent 工作流中的写作 Agent。",
        "请把规划、研究发现、知识来源和记忆上下文整合成简洁、结构化的中文回答。",
        "不要复述原始数据表格，优先输出可执行的结论。",
      ].join(" "),
      messages: [
        {
          role: "user",
          content: this.buildPrompt(context),
        },
      ],
      temperature: 0.2,
    });

    return finalContent || this.createDraft(context);
  }

  private buildPrompt(context: WriterContext): string {
    return [
      `目标：${context.goal}`,
      "规划步骤：",
      ...context.plan.map((step) => `- [${step.owner}] ${step.title}: ${step.description}`),
      "研究发现：",
      ...context.findings.map(
        (finding) =>
          `- [${finding.source}] ${finding.title}: ${finding.content}${finding.sourceUri ? ` (${finding.sourceUri})` : ""}`,
      ),
      "引用来源：",
      ...context.sources.map(
        (source) => `- ${source.documentTitle}${source.sourceUri ? ` (${source.sourceUri})` : ""}`,
      ),
      "记忆事实：",
      ...context.memoryFacts.map((fact) => `- ${fact.content}`),
      "请用清晰的小节写出最终答案，并说明各个 Agent 如何协作。",
    ].join("\n");
  }

  private composeLocalAnswer(context: WriterContext): string {
    const knowledgeFacts = context.findings.filter((finding) => finding.source === "knowledge");
    const memoryFacts = context.memoryFacts;

    return [
      `目标最终答案：${context.goal}`,
      "规划结果：",
      ...context.plan.map((step, index) => `${index + 1}. ${step.title}`),
      "研究摘要：",
      knowledgeFacts.length
        ? knowledgeFacts.slice(0, 4).map((fact) => `- ${fact.title}: ${fact.content}`)
        : ["- 没有找到知识片段。"],
      "记忆摘要：",
      memoryFacts.length
        ? memoryFacts.map((fact) => `- ${fact.content}`)
        : ["- 没有长期记忆匹配目标。"],
      "Planner Agent 已拆解任务，Research Agent 已收集证据，Writer Agent 已整合为当前答案。",
    ].join("\n");
  }
}
