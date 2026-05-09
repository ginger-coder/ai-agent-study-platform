"use client";

import { useRef, type FormEvent } from "react";
import { ArrowUpRight, RotateCcw, Wand2 } from "lucide-react";
import type { AgentStreamEvent } from "@agent-lab/shared";
import { Button } from "@/components/ui/button";
import { streamAgentExecution } from "@/lib/agent-api";
import { cn } from "@/lib/utils";
import { useAgentStore } from "@/store/use-agent-store";

const examples = [
  "计算 18 * 7 + 4，并解释结果。",
  "今天上海的日期和时间是什么？",
  "搜索 Agent 架构的核心概念，然后检查数据库。",
];

function Badge({ label }: { label: string }) {
  return (
    <span className="inline-flex rounded-full border bg-slate-100 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-slate-700">
      {label}
    </span>
  );
}

function EventCard({ event }: { event: AgentStreamEvent }) {
  const base = "rounded-lg border bg-white p-4 shadow-sm";

  if (event.type === "user_input") {
    return (
      <div className={base}>
        <div className="mb-2">
          <Badge label="输入" />
        </div>
        <p className="whitespace-pre-wrap text-sm leading-6">{event.input}</p>
      </div>
    );
  }

  if (event.type === "thought") {
    return (
      <div className={cn(base, "border-blue-200 bg-blue-50")}>
        <div className="mb-2">
          <Badge label="思考" />
        </div>
        <p className="whitespace-pre-wrap text-sm leading-6 text-blue-950">{event.content}</p>
      </div>
    );
  }

  if (event.type === "tool_call") {
    return (
      <div className={cn(base, "border-amber-200 bg-amber-50")}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <Badge label="工具调用" />
          <span className="text-xs font-mono text-amber-800">{event.callId}</span>
        </div>
        <p className="text-sm font-semibold text-amber-950">{event.toolName}</p>
        <pre className="mt-2 overflow-x-auto rounded-md bg-white p-3 text-xs text-slate-700">
          {JSON.stringify(event.input, null, 2)}
        </pre>
      </div>
    );
  }

  if (event.type === "tool_result") {
    return (
      <div className={cn(base, "border-emerald-200 bg-emerald-50")}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <Badge label="工具结果" />
          <span className="text-xs font-mono text-emerald-800">{event.callId}</span>
        </div>
        <p className="text-sm font-semibold text-emerald-950">{event.toolName}</p>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-emerald-950">
          {event.output}
        </p>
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

  return (
    <div className={cn(base, "border-red-200 bg-red-50")}>
      <div className="mb-2">
        <Badge label="错误" />
      </div>
      <p className="text-sm text-red-800">{event.message}</p>
    </div>
  );
}

export function AgentScreen() {
  const abortControllerRef = useRef<AbortController | null>(null);
  const {
    input,
    isStreaming,
    error,
    events,
    finalAnswer,
    setInput,
    pushEvent,
    setStreaming,
    setError,
    setFinalAnswer,
    reset,
  } = useAgentStore();

  const runAgent = async () => {
    const content = input.trim();
    if (!content || isStreaming) {
      return;
    }

    reset();
    setInput(content);
    setStreaming(true);
    setError(null);

    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    try {
      await streamAgentExecution({
        input: content,
        signal: abortControllerRef.current.signal,
        onEvent: (event) => {
          pushEvent(event);
          if (event.type === "final") {
            setFinalAnswer(event.content);
          }
          if (event.type === "error") {
            setError(event.message);
          }
        },
      });
    } catch (streamError) {
      setError(streamError instanceof Error ? streamError.message : "智能体执行失败");
    } finally {
      setStreaming(false);
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runAgent();
  };

  const applyExample = (value: string) => {
    setInput(value);
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(30,41,59,0.06),_transparent_40%),linear-gradient(180deg,_#f8fafc_0%,_#ffffff_50%,_#f8fafc_100%)]">
      <div className="mx-auto grid min-h-screen max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="rounded-lg border bg-white/80 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold">智能体执行器</h1>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            第三阶段：显式思考、工具调用、工具结果与最终归纳。
          </p>

          <div className="mt-6 space-y-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              示例
            </p>
            {examples.map((example) => (
              <button
                key={example}
                className="block w-full rounded-lg border bg-slate-50 px-3 py-3 text-left text-sm leading-6 text-slate-700 transition hover:bg-slate-100"
                onClick={() => applyExample(example)}
                type="button"
              >
                {example}
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-lg border bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              可用工具
            </p>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              <li>calculatorTool</li>
              <li>searchTool</li>
              <li>dateTool</li>
              <li>databaseTool</li>
            </ul>
          </div>

          <div className="mt-6 flex gap-3">
            <Button className="w-full" variant="outline" onClick={reset} type="button">
              <RotateCcw className="h-4 w-4" />
              重置
            </Button>
          </div>
        </aside>

        <section className="flex min-h-[calc(100vh-3rem)] flex-col rounded-lg border bg-white/90 shadow-sm backdrop-blur">
          <div className="border-b px-5 py-4">
            <p className="text-sm font-medium text-muted-foreground">执行流</p>
            <h2 className="text-xl font-semibold">查看智能体如何决策并执行</h2>
          </div>

          <div className="grid flex-1 gap-6 overflow-y-auto px-5 py-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              {events.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-slate-50 p-6 text-sm text-muted-foreground">
                  运行示例或输入请求即可查看执行轨迹。
                </div>
              ) : (
                events.map((event, index) => (
                  <EventCard key={`${event.type}-${index}`} event={event} />
                ))
              )}

              {error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  当前输入
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{input || "空"}</p>
              </div>

              <div className="rounded-lg border bg-white p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  最终答案
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                  {finalAnswer || "等待执行..."}
                </p>
              </div>

              <form className="rounded-lg border bg-white p-4 shadow-sm" onSubmit={onSubmit}>
                <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  请求
                </label>
                <textarea
                  className="mt-3 min-h-[160px] w-full resize-y rounded-lg border bg-white p-4 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="例如：做数学计算、查询日期、查数据库，或者搜索后回答。"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">工具调用和结果会按顺序流式显示。</p>
                  <Button disabled={isStreaming} type="submit">
                    <ArrowUpRight className="h-4 w-4" />
                    运行
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
