"use client";

import { useRef, useState, type FormEvent } from "react";
import { GitBranch, Loader2, Play, RefreshCcw } from "lucide-react";
import type {
  WorkflowPlanStep,
  WorkflowRequest,
  WorkflowResearchFinding,
  WorkflowStreamEvent,
} from "@agent-lab/shared";
import { Button } from "@/components/ui/button";
import { streamWorkflowRun } from "@/lib/workflow-api";
import { cn } from "@/lib/utils";

type EventItem = WorkflowStreamEvent | { type: "token_stream"; content: string };

const examples = [
  "帮我理解agent工作流和记忆的核心概念。",
  "为一个带知识库搜索的 AI 学习助手功能做规划。",
  "解释规划、研究和写作agent是如何协作的。",
];

function Badge({ label }: { label: string }) {
  return (
    <span className="inline-flex rounded-full border bg-slate-100 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-slate-700">
      {label}
    </span>
  );
}

function StepList({ plan }: { plan: WorkflowPlanStep[] }) {
  return (
    <div className="space-y-2">
      {plan.map((step) => (
        <div key={step.id} className="rounded-lg border bg-white p-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-900">{step.title}</p>
            <Badge
              label={
                step.owner === "planner" ? "规划" : step.owner === "research" ? "研究" : "写作"
              }
            />
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-700">{step.description}</p>
        </div>
      ))}
    </div>
  );
}

function ResearchList({ findings }: { findings: WorkflowResearchFinding[] }) {
  if (findings.length === 0) {
    return <p className="text-sm text-muted-foreground">暂无发现。</p>;
  }

  return (
    <div className="space-y-2">
      {findings.map((finding) => (
        <div key={finding.id} className="rounded-lg border bg-white p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900">{finding.title}</p>
              <p className="text-xs text-muted-foreground">
                {finding.source === "knowledge" ? "知识库" : "记忆"}
              </p>
            </div>
            {typeof finding.score === "number" ? (
              <span className="text-xs font-mono text-slate-500">{finding.score.toFixed(3)}</span>
            ) : null}
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
            {finding.content}
          </p>
        </div>
      ))}
    </div>
  );
}

function EventCard({ event, isStreamingToken }: { event: EventItem; isStreamingToken?: boolean }) {
  const base = "rounded-lg border bg-white p-4 shadow-sm";

  if (event.type === "workflow_started") {
    return (
      <div className={base}>
        <div className="mb-2">
          <Badge label="工作流已开始" />
        </div>
        <p className="text-sm leading-6 text-slate-900">{event.goal}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          提供方：{event.provider} / 用户：{event.userId}
        </p>
      </div>
    );
  }

  if (event.type === "planner_plan") {
    return (
      <div className={cn(base, "border-blue-200 bg-blue-50")}>
        <div className="mb-2">
          <Badge label="规划器" />
        </div>
        <p className="whitespace-pre-wrap text-sm leading-6 text-blue-950">{event.summary}</p>
        <div className="mt-3">
          <StepList plan={event.plan} />
        </div>
      </div>
    );
  }

  if (event.type === "research_result") {
    return (
      <div className={cn(base, "border-emerald-200 bg-emerald-50")}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Badge label="研究器" />
          <span className="text-xs font-mono text-emerald-800">{event.stepId}</span>
        </div>
        <p className="text-sm font-medium text-emerald-950">查询</p>
        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-emerald-950">{event.query}</p>
        <div className="mt-3">
          <ResearchList findings={event.findings} />
        </div>
        <p className="mt-3 text-xs text-emerald-800">
          来源：{event.sources.length} / 记忆：{event.memoryFacts.length}
        </p>
      </div>
    );
  }

  if (event.type === "writer_draft") {
    return (
      <div className={cn(base, "border-amber-200 bg-amber-50")}>
        <div className="mb-2">
          <Badge label="写作草稿" />
        </div>
        <pre className="whitespace-pre-wrap rounded-lg bg-white p-3 text-xs leading-6 text-amber-950">
          {event.draft}
        </pre>
      </div>
    );
  }

  if (event.type === "token_stream") {
    return (
      <div className={cn(base, "border-slate-200 bg-slate-50")}>
        <div className="mb-2">
          <Badge label={isStreamingToken ? "流式输出中" : "流式输出"} />
        </div>
        <p className="whitespace-pre-wrap text-sm leading-6 text-slate-900">{event.content}</p>
      </div>
    );
  }

  if (event.type === "final") {
    return (
      <div className={cn(base, "border-slate-300 bg-slate-50")}>
        <div className="mb-2">
          <Badge label="最终结果" />
        </div>
        <p className="whitespace-pre-wrap text-sm leading-6 text-slate-900">{event.content}</p>
      </div>
    );
  }

  if ("message" in event) {
    return (
      <div className={cn(base, "border-red-200 bg-red-50")}>
        <div className="mb-2">
          <Badge label="错误" />
        </div>
        <p className="text-sm text-red-800">{event.message}</p>
      </div>
    );
  }

  return (
    <div className={cn(base, "border-slate-200 bg-slate-50")}>
      <div className="mb-2">
        <Badge label="流式输出" />
      </div>
      <p className="whitespace-pre-wrap text-sm leading-6 text-slate-900">{event.content}</p>
    </div>
  );
}

export function WorkflowScreen() {
  const abortControllerRef = useRef<AbortController | null>(null);
  const [goal, setGoal] = useState(examples[0]);
  const [provider, setProvider] = useState<WorkflowRequest["provider"]>("mock");
  const [userId, setUserId] = useState("local-user");
  const [knowledgeTopK, setKnowledgeTopK] = useState(4);
  const [isRunning, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [finalAnswer, setFinalAnswer] = useState("");

  const updateStreamingToken = (content: string) => {
    setEvents((current) => {
      const next = [...current];
      const lastIndex = next.length - 1;
      const last = next[lastIndex];

      if (last?.type === "token_stream") {
        next[lastIndex] = { type: "token_stream", content };
        return next;
      }

      next.push({ type: "token_stream", content });
      return next;
    });
  };

  const runWorkflow = async () => {
    const content = goal.trim();
    if (!content || isRunning) {
      return;
    }

    setEvents([]);
    setFinalAnswer("");
    setError(null);
    setRunning(true);

    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    try {
      await streamWorkflowRun({
        request: {
          goal: content,
          provider,
          userId: userId.trim() || "local-user",
          knowledgeTopK,
        },
        signal: abortControllerRef.current.signal,
        onEvent: (event) => {
          if (event.type === "token") {
            updateStreamingToken(event.content);
          } else {
            setEvents((current) => [...current, event]);
          }

          if (event.type === "final") {
            setFinalAnswer(event.content);
          }

          if (event.type === "error") {
            setError(event.message);
          }
        },
      });
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "工作流执行失败");
    } finally {
      setRunning(false);
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runWorkflow();
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <section className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">工作流</h2>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              PlannerAgent 负责拆解任务，ResearchAgent 负责收集知识库和记忆上下文，WriterAgent
              负责产出最终答案。
            </p>

            <div className="mt-5 space-y-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                示例
              </p>
              {examples.map((example) => (
                <button
                  key={example}
                  className="block w-full rounded-lg border bg-slate-50 px-3 py-3 text-left text-sm leading-6 text-slate-700 transition hover:bg-slate-100"
                  onClick={() => setGoal(example)}
                  type="button"
                >
                  {example}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-lg border bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              配置
            </p>
            <div className="mt-3 space-y-3">
              <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                提供方
              </label>
              <select
                className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={provider}
                onChange={(event) => setProvider(event.target.value as WorkflowRequest["provider"])}
              >
                <option value="mock">mock</option>
                <option value="openai">openai</option>
                <option value="qwen">qwen</option>
              </select>

              <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                用户 ID
              </label>
              <input
                className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
              />

              <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                知识检索 Top K
              </label>
              <input
                className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                min={1}
                max={8}
                type="number"
                value={knowledgeTopK}
                onChange={(event) => setKnowledgeTopK(Number(event.target.value) || 4)}
              />
            </div>
          </section>

          <section className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                最终结果
              </p>
              <Button
                className="h-8 px-3"
                onClick={() => {
                  setEvents([]);
                  setFinalAnswer("");
                  setError(null);
                }}
                type="button"
                variant="outline"
              >
                <RefreshCcw className="h-4 w-4" />
              </Button>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-900">
              {finalAnswer || "运行一次工作流即可查看综合后的答案。"}
            </p>
          </section>
        </aside>

        <section className="rounded-lg border bg-white shadow-sm">
          <div className="border-b px-5 py-4">
            <p className="text-sm font-medium text-muted-foreground">多 Agent 轨迹</p>
            <h2 className="text-xl font-semibold">查看规划、研究和写作如何协作</h2>
          </div>

          <div className="grid gap-6 p-5 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="space-y-4">
              <form className="space-y-3" onSubmit={onSubmit}>
                <textarea
                  className="min-h-[140px] w-full resize-y rounded-lg border bg-white p-4 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={goal}
                  onChange={(event) => setGoal(event.target.value)}
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    mock 模式下工作流是确定性的，并且无需 API Key 也能运行。
                  </p>
                  <Button disabled={isRunning} type="submit">
                    {isRunning ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                    运行
                  </Button>
                </div>
              </form>

              {error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <div className="space-y-4">
                {events.length === 0 ? (
                  <div className="rounded-lg border border-dashed bg-slate-50 p-6 text-sm text-muted-foreground">
                    运行工作流即可查看每个 Agent 的输出。
                  </div>
                ) : (
                  events.map((event, index) => (
                    <EventCard
                      key={`${event.type}-${index}`}
                      event={event}
                      isStreamingToken={event.type === "token_stream"}
                    />
                  ))
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  目标
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{goal || "空"}</p>
              </div>
              <div className="rounded-lg border bg-white p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  当前提供方
                </p>
                <p className="mt-2 text-sm font-medium text-slate-900">{provider}</p>
              </div>
              <div className="rounded-lg border bg-white p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  轨迹数量
                </p>
                <p className="mt-2 text-sm font-medium text-slate-900">{events.length}</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
