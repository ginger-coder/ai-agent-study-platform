"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, RotateCcw, Sparkles } from "lucide-react";
import type {
  ChatAssistantEvent,
  ChatMessage,
  ChatModeName,
  ChatProviderName,
} from "@agent-lab/shared";
import { Button } from "@/components/ui/button";
import { streamChat } from "@/lib/chat-api";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/store/use-chat-store";

const providerOptions: Array<{ label: string; value: ChatProviderName; hint: string }> = [
  { label: "模拟", value: "mock", hint: "本地兜底" },
  { label: "OpenAI", value: "openai", hint: "兼容接口" },
  { label: "Qwen", value: "qwen", hint: "兼容接口" },
];

const modeOptions: Array<{ label: string; value: ChatModeName; hint: string }> = [
  { label: "对话", value: "chat", hint: "自然聊天" },
  { label: "agent", value: "agent", hint: "工具调用" },
  { label: "工作流", value: "workflow", hint: "多 Agent 协作" },
];

type TimelineItem =
  | {
      id: string;
      kind: "message";
      message: ChatMessage;
    }
  | {
      id: string;
      kind: "process";
      event: Extract<ChatAssistantEvent, { type: "process" }>;
    };

const initialTimeline: TimelineItem[] = [
  {
    id: "welcome",
    kind: "message",
    message: {
      role: "assistant",
      content:
        "我是你的 AI 学习助手。我可以自然对话、调用工具、检索知识、记住上下文，并支持工作流任务。",
    },
  },
];

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-lg border px-4 py-3 text-sm leading-6 shadow-sm",
          isUser ? "border-primary/20 bg-primary text-primary-foreground" : "bg-card",
        )}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  );
}

function ProcessBubble({ event }: { event: Extract<TimelineItem, { kind: "process" }>["event"] }) {
  const base = "max-w-[92%] rounded-lg border px-4 py-3 text-sm leading-6 shadow-sm";

  const title = event.title;
  const badge =
    event.source === "agent"
      ? {
          label: "agent",
          tone: "border-amber-200 bg-amber-50 text-amber-900",
        }
      : {
          label: "工作流",
          tone: "border-blue-200 bg-blue-50 text-blue-900",
        };

  if (event.source === "agent") {
    if (event.stage === "tool_call") {
      return (
        <div className={cn(base, "border-amber-200 bg-amber-50")}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="rounded-full border border-amber-200 bg-white px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-amber-900">
              {badge.label}
            </span>
            {event.callId ? (
              <span className="text-xs font-mono text-amber-800">{event.callId}</span>
            ) : null}
          </div>
          <p className="text-sm font-medium text-amber-950">{title}</p>
          <pre className="mt-2 overflow-x-auto rounded-md bg-white p-3 text-xs text-slate-700">
            {event.content}
          </pre>
        </div>
      );
    }

    if (event.stage === "tool_result") {
      return (
        <div className={cn(base, "border-emerald-200 bg-emerald-50")}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-emerald-900">
              {badge.label}
            </span>
            {event.callId ? (
              <span className="text-xs font-mono text-emerald-800">{event.callId}</span>
            ) : null}
          </div>
          <p className="text-sm font-medium text-emerald-950">{title}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-emerald-950">
            {event.content}
          </p>
        </div>
      );
    }

    return (
      <div className={cn(base, "border-slate-200 bg-slate-50")}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-slate-700">
            {badge.label}
          </span>
          {event.callId ? (
            <span className="text-xs font-mono text-slate-500">{event.callId}</span>
          ) : null}
        </div>
        <p className="text-sm font-medium text-slate-900">{title}</p>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{event.content}</p>
      </div>
    );
  }

  if (event.stage === "planner_plan") {
    return (
      <div className={cn(base, "border-blue-200 bg-blue-50")}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <span
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide",
              badge.tone,
            )}
          >
            {badge.label}
          </span>
          {event.goal ? <span className="text-xs text-blue-800">目标</span> : null}
        </div>
        <p className="text-sm font-medium text-blue-950">{title}</p>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-blue-950">{event.content}</p>
        {event.plan?.length ? (
          <ol className="mt-3 space-y-2">
            {event.plan.map((step) => (
              <li key={step.id} className="rounded-md border border-blue-200 bg-white px-3 py-2">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-slate-900">{step.title}</p>
                  <span className="text-[11px] uppercase tracking-wide text-slate-500">
                    {step.owner === "planner"
                      ? "规划"
                      : step.owner === "research"
                        ? "研究"
                        : "写作"}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-700">{step.description}</p>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    );
  }

  if (event.stage === "research_result") {
    return (
      <div className={cn(base, "border-emerald-200 bg-emerald-50")}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <span
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide",
              badge.tone,
            )}
          >
            {badge.label}
          </span>
          <span className="text-xs text-emerald-800">{event.stepId ?? "研究步骤"}</span>
        </div>
        <p className="text-sm font-medium text-emerald-950">{title}</p>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-emerald-950">
          查询：{event.query || event.content}
        </p>
        <div className="mt-3 grid gap-2">
          <p className="text-xs uppercase tracking-wide text-emerald-800">
            {event.findings?.length ?? 0} 条发现 / {event.sources?.length ?? 0} 个来源 /{" "}
            {event.memoryFacts?.length ?? 0} 条记忆
          </p>
          {event.findings?.slice(0, 3).map((finding) => (
            <div
              key={finding.id}
              className="rounded-md border border-emerald-200 bg-white px-3 py-2"
            >
              <p className="text-sm font-medium text-slate-900">{finding.title}</p>
              <p className="mt-1 text-sm leading-6 text-slate-700">{finding.content}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (event.stage === "writer_draft") {
    return (
      <div className={cn(base, "border-amber-200 bg-amber-50")}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <span
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide",
              badge.tone,
            )}
          >
            {badge.label}
          </span>
        </div>
        <p className="text-sm font-medium text-amber-950">{title}</p>
        <pre className="mt-2 max-h-[320px] overflow-auto whitespace-pre-wrap rounded-md bg-white p-3 text-xs leading-6 text-amber-950">
          {event.content}
        </pre>
      </div>
    );
  }

  return (
    <div className={cn(base, "border-slate-300 bg-slate-50")}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span
          className={cn(
            "rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide",
            badge.tone,
          )}
        >
          {badge.label}
        </span>
      </div>
      <p className="text-sm font-medium text-slate-900">{title}</p>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-900">{event.content}</p>
    </div>
  );
}

export function ChatScreen() {
  const [input, setInput] = useState("");
  const abortControllerRef = useRef<AbortController | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>(initialTimeline);
  const {
    messages,
    provider,
    mode,
    isStreaming,
    error,
    setError,
    setProvider,
    setMode,
    setMessages,
    updateLastAssistantMessage,
    setStreaming,
    resetConversation,
  } = useChatStore();

  const appendTimelineItem = (item: TimelineItem) => {
    setTimeline((current) => [...current, item]);
  };

  const updateLastAssistantTimelineMessage = (content: string) => {
    setTimeline((current) => {
      const next = [...current];
      for (let index = next.length - 1; index >= 0; index -= 1) {
        const item = next[index];
        if (item.kind === "message" && item.message.role === "assistant") {
          next[index] = {
            ...item,
            message: {
              ...item.message,
              content,
            },
          };
          return next;
        }
      }

      return [
        ...next,
        {
          id: `${Date.now()}-assistant`,
          kind: "message",
          message: {
            role: "assistant",
            content,
          },
        },
      ];
    });
  };

  const sendMessage = async () => {
    const content = input.trim();
    if (!content || isStreaming) {
      return;
    }

    const userMessage: ChatMessage = { role: "user", content };
    const assistantMessage: ChatMessage = { role: "assistant", content: "" };
    const nextMessages: ChatMessage[] = [...messages, userMessage];
    const isPlainChat = mode === "chat";

    setInput("");
    setMessages(isPlainChat ? [...nextMessages, assistantMessage] : nextMessages);
    setStreaming(true);
    setError(null);

    appendTimelineItem({
      id: `${Date.now()}-user`,
      kind: "message",
      message: userMessage,
    });
    if (isPlainChat) {
      appendTimelineItem({
        id: `${Date.now()}-assistant`,
        kind: "message",
        message: assistantMessage,
      });
    }

    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    try {
      await streamChat({
        messages: nextMessages,
        provider,
        mode,
        signal: abortControllerRef.current.signal,
        onEvent: (event) => {
          if (event.type === "token" || event.type === "final") {
            updateLastAssistantMessage(event.content);
            updateLastAssistantTimelineMessage(event.content);
          }

          if (event.type === "process") {
            appendTimelineItem({
              id: `${Date.now()}-${Math.random()}`,
              kind: "process",
              event,
            });
          }

          if (event.type === "error") {
            setError(event.message);
          }
        },
      });
    } catch (streamError) {
      setError(streamError instanceof Error ? streamError.message : "发送失败");
    } finally {
      setStreaming(false);
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendMessage();
  };

  const onResetConversation = () => {
    resetConversation();
    setTimeline(initialTimeline);
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(15,23,42,0.05),_transparent_35%),linear-gradient(180deg,_#f8fafc_0%,_#ffffff_52%,_#f8fafc_100%)]">
      <div className="mx-auto grid min-h-screen max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="rounded-lg border bg-white/80 p-5 shadow-sm backdrop-blur">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold">Agent 实验室对话</h1>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            支持自然多轮对话、流式输出和提供方切换。
          </p>

          <div className="mt-6 space-y-3">
            <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              提供方
            </label>
            <select
              className="h-10 w-full rounded-md border bg-white px-3 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
              value={provider}
              onChange={(event) => setProvider(event.target.value as ChatProviderName)}
            >
              {providerOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} - {option.hint}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-6 space-y-3">
            <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              聊天模式
            </label>
            <select
              className="h-10 w-full rounded-md border bg-white px-3 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
              value={mode}
              onChange={(event) => setMode(event.target.value as ChatModeName)}
            >
              {modeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} - {option.hint}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-6 rounded-lg border bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              当前状态
            </p>
            <p className="mt-2 text-sm">{isStreaming ? "正在流式输出..." : "空闲"}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              `mock` 无需 API Key 即可运行。`openai` 和 `qwen` 使用兼容接口。`agent` 和 `workflow`
              会把同一轮输入路由到工具执行器或多 Agent 工作流。
            </p>
          </div>

          <div className="mt-6 flex gap-3">
            <Button
              className="w-full"
              variant="outline"
              onClick={onResetConversation}
              type="button"
            >
              <RotateCcw className="h-4 w-4" />
              重置
            </Button>
          </div>
        </aside>

        <section className="flex min-h-[calc(100vh-3rem)] flex-col rounded-lg border bg-white/90 shadow-sm backdrop-blur">
          <div className="border-b px-5 py-4">
            <p className="text-sm font-medium text-muted-foreground">对话</p>
            <h2 className="text-xl font-semibold">与助手自然聊天</h2>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-6">
            {timeline.map((item) =>
              item.kind === "message" ? (
                <MessageBubble key={item.id} message={item.message} />
              ) : (
                <ProcessBubble key={item.id} event={item.event} />
              ),
            )}
            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            ) : null}
          </div>

          <form className="border-t p-4" onSubmit={onSubmit}>
            <div className="flex flex-col gap-3">
              <textarea
                className="min-h-[120px] w-full resize-y rounded-lg border bg-white p-4 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="例如：解释一下 Agent 是怎么工作的"
                value={input}
                onChange={(event) => setInput(event.target.value)}
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  最后一条助手消息会通过 SSE 逐步更新。
                </p>
                <Button disabled={isStreaming} type="submit">
                  <ArrowUpRight className="h-4 w-4" />
                  发送
                </Button>
              </div>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
