"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Brain, Loader2, Plus, Send, Sparkles } from "lucide-react";
import type { ChatMessage, MemoryItem, MemorySnapshot } from "@agent-lab/shared";
import { Button } from "@/components/ui/button";
import { addMemoryFact, getMemorySnapshot, streamMemoryChat } from "@/lib/memory-api";
import { cn } from "@/lib/utils";

type TimelineItem =
  | {
      type: "user";
      content: string;
    }
  | {
      type: "assistant";
      content: string;
    }
  | {
      type: "memory";
      shortTerm: ChatMessage[];
      longTerm: MemoryItem[];
    };

const USER_ID = "local-user";

export function MemoryScreen() {
  const abortControllerRef = useRef<AbortController | null>(null);
  const [snapshot, setSnapshot] = useState<MemorySnapshot | null>(null);
  const [message, setMessage] = useState("记住我的名字是 Alex，并且我更喜欢简洁的回答。");
  const [fact, setFact] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [isChatting, setChatting] = useState(false);
  const [isSavingFact, setSavingFact] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    setSnapshot(await getMemorySnapshot(USER_ID));
  };

  useEffect(() => {
    refresh().catch((loadError) => {
      setError(loadError instanceof Error ? loadError.message : "加载记忆失败");
    });
  }, []);

  const onSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = message.trim();
    if (!content || isChatting) {
      return;
    }

    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();
    setError(null);
    setChatting(true);
    setMessage("");
    setTimeline((items) => [
      ...items,
      { type: "user", content },
      { type: "assistant", content: "" },
    ]);

    try {
      await streamMemoryChat({
        request: {
          userId: USER_ID,
          conversationId,
          message: content,
          provider: "mock",
        },
        signal: abortControllerRef.current.signal,
        onEvent: (event) => {
          if (event.type === "memory_context") {
            setTimeline((items) => [
              ...items.slice(0, -1),
              {
                type: "memory",
                shortTerm: event.shortTerm,
                longTerm: event.longTerm,
              },
              items[items.length - 1],
            ]);
          }

          if (event.type === "token") {
            setTimeline((items) =>
              items.map((item, index) =>
                index === items.length - 1 && item.type === "assistant"
                  ? { ...item, content: event.content }
                  : item,
              ),
            );
          }

          if (event.type === "saved" || event.type === "final") {
            setConversationId(event.conversationId);
          }

          if (event.type === "error") {
            setError(event.message);
          }
        },
      });

      await refresh();
    } catch (chatError) {
      setError(chatError instanceof Error ? chatError.message : "记忆对话失败");
    } finally {
      setChatting(false);
    }
  };

  const onAddFact = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = fact.trim();
    if (!content || isSavingFact) {
      return;
    }

    setSavingFact(true);
    setError(null);
    try {
      await addMemoryFact({
        userId: USER_ID,
        content,
      });
      setFact("");
      await refresh();
    } catch (factError) {
      setError(factError instanceof Error ? factError.message : "保存记忆失败");
    } finally {
      setSavingFact(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <section className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">记忆</h2>
            </div>

            <form className="mt-5 space-y-3" onSubmit={onAddFact}>
              <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                长期记忆
              </label>
              <textarea
                className="min-h-[90px] w-full resize-y rounded-lg border bg-white p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="我更喜欢简洁的回答。"
                value={fact}
                onChange={(event) => setFact(event.target.value)}
              />
              <Button className="w-full" disabled={isSavingFact} type="submit" variant="outline">
                {isSavingFact ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                保存
              </Button>
            </form>
          </section>

          <section className="rounded-lg border bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              长期记忆
            </p>
            <div className="mt-3 space-y-3">
              {snapshot?.longTerm.length ? (
                snapshot.longTerm.map((item) => (
                  <div key={item.id} className="rounded-lg border bg-slate-50 p-3">
                    <p className="text-sm leading-6 text-slate-800">{item.content}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{item.source}</p>
                  </div>
                ))
              ) : (
                <div className="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">
                  还没有长期记忆。
                </div>
              )}
            </div>
          </section>

          <section className="rounded-lg border bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              对话记录
            </p>
            <div className="mt-3 space-y-3">
              {snapshot?.conversations.length ? (
                snapshot.conversations.map((conversation) => (
                  <button
                    key={conversation.id}
                    className={cn(
                      "block w-full rounded-lg border px-3 py-3 text-left text-sm transition hover:bg-slate-50",
                      conversation.id === conversationId ? "border-primary bg-blue-50" : "bg-white",
                    )}
                    onClick={() => setConversationId(conversation.id)}
                    type="button"
                  >
                    <span className="block truncate font-medium">{conversation.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {conversation.messageCount} 条消息
                    </span>
                  </button>
                ))
              ) : (
                <div className="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">
                  还没有已保存的对话。
                </div>
              )}
            </div>
          </section>
        </aside>

        <section className="rounded-lg border bg-white shadow-sm">
          <div className="border-b px-5 py-4">
            <p className="text-sm font-medium text-muted-foreground">记忆对话</p>
            <h2 className="text-xl font-semibold">结合用户上下文回答</h2>
          </div>

          <div className="flex min-h-[680px] flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {timeline.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-slate-50 p-6 text-sm text-muted-foreground">
                  先开始一次记忆对话，或者保存一条长期记忆。
                </div>
              ) : (
                timeline.map((item, index) => {
                  if (item.type === "memory") {
                    return (
                      <div key={`memory-${index}`} className="rounded-lg border bg-blue-50 p-4">
                        <div className="mb-2 flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-primary" />
                          <span className="text-xs font-medium uppercase tracking-wide text-primary">
                            记忆上下文
                          </span>
                        </div>
                        <p className="text-sm text-slate-700">
                          {item.shortTerm.length} 条短期消息 / {item.longTerm.length} 条长期记忆
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={`${item.type}-${index}`}
                      className={cn(
                        "rounded-lg border p-4",
                        item.type === "user"
                          ? "bg-slate-900 text-white"
                          : "bg-slate-50 text-slate-900",
                      )}
                    >
                      <p className="mb-2 text-xs font-medium uppercase tracking-wide opacity-70">
                        {item.type === "user" ? "用户" : "助手"}
                      </p>
                      <p className="whitespace-pre-wrap text-sm leading-7">
                        {item.content || "正在思考..."}
                      </p>
                    </div>
                  );
                })
              )}

              {error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}
            </div>

            <form className="border-t p-5" onSubmit={onSend}>
              <textarea
                className="min-h-[110px] w-full resize-y rounded-lg border bg-white p-4 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  消息会保存到短期记忆，有用的事实会进入长期记忆。
                </p>
                <Button disabled={isChatting} type="submit">
                  {isChatting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  发送
                </Button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
