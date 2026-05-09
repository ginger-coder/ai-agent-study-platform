import { Injectable } from "@nestjs/common";
import type { WorkflowPlanStep } from "@agent-lab/shared";

@Injectable()
export class PlannerAgent {
  plan(goal: string): WorkflowPlanStep[] {
    const normalizedGoal = goal.trim();
    const lower = normalizedGoal.toLowerCase();
    const focus = this.detectFocus(lower);
    const steps: WorkflowPlanStep[] = [
      {
        id: "plan-1",
        title: "明确任务",
        description: `为以下目标定义目标、范围和约束：${normalizedGoal}`,
        owner: "planner",
      },
      {
        id: "plan-2",
        title: "研究支撑证据",
        description: this.researchDescription(focus),
        owner: "research",
      },
      {
        id: "plan-3",
        title: "检查记忆上下文",
        description: "查看用户历史和长期记忆，找出相关偏好或先前上下文。",
        owner: "research",
      },
      {
        id: "plan-4",
        title: "综合答案",
        description: this.writeDescription(focus),
        owner: "writer",
      },
    ];

    return steps;
  }

  summarize(goal: string, plan: WorkflowPlanStep[]): string {
    const titles = plan.map((step) => step.title).join(" -> ");
    return `PlannerAgent 已将“${goal.trim()}”拆成 ${plan.length} 步：${titles}。`;
  }

  private detectFocus(goal: string): "learning" | "implementation" | "analysis" | "general" {
    if (this.containsAny(goal, ["build", "implement", "code", "feature", "fix"])) {
      return "implementation";
    }

    if (this.containsAny(goal, ["compare", "analyze", "research", "evaluate", "why"])) {
      return "analysis";
    }

    if (this.containsAny(goal, ["learn", "teach", "explain", "understand", "study"])) {
      return "learning";
    }

    return "general";
  }

  private researchDescription(
    focus: "learning" | "implementation" | "analysis" | "general",
  ): string {
    if (focus === "implementation") {
      return "检索知识库中的实现模式、架构说明和示例。";
    }

    if (focus === "analysis") {
      return "收集能够支持用户比较或分析请求的证据。";
    }

    if (focus === "learning") {
      return "找到简洁的说明材料，帮助逐步讲解这个概念。";
    }

    return "从知识库中收集与任务最相关的上下文。";
  }

  private writeDescription(focus: "learning" | "implementation" | "analysis" | "general"): string {
    if (focus === "implementation") {
      return "把收集到的证据整理成可执行、偏实现的回答。";
    }

    if (focus === "analysis") {
      return "把收集到的证据整理成结构化说明，并给出清晰结论。";
    }

    if (focus === "learning") {
      return "把收集到的证据整理成偏教学的讲解。";
    }

    return "把收集到的证据整理成简洁的最终答案。";
  }

  private containsAny(input: string, terms: string[]): boolean {
    return terms.some((term) => input.includes(term));
  }
}
