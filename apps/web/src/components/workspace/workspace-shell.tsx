"use client";

import { useState } from "react";
import { Bot, Brain, GitBranch, Library, MessageSquareText } from "lucide-react";
import { ChatScreen } from "@/components/chat/chat-screen";
import { AgentScreen } from "@/components/agent/agent-screen";
import { KnowledgeScreen } from "@/components/knowledge/knowledge-screen";
import { MemoryScreen } from "@/components/memory/memory-screen";
import { WorkflowScreen } from "@/components/workflow/workflow-screen";
import { cn } from "@/lib/utils";

type Mode = "chat" | "agent" | "workflow" | "knowledge" | "memory";

const modes: Array<{ value: Mode; label: string; icon: typeof MessageSquareText }> = [
  { value: "chat", label: "对话", icon: MessageSquareText },
  { value: "agent", label: "agent", icon: Bot },
  { value: "workflow", label: "工作流", icon: GitBranch },
  { value: "knowledge", label: "知识库", icon: Library },
  { value: "memory", label: "记忆", icon: Brain },
];

export function WorkspaceShell() {
  const [mode, setMode] = useState<Mode>("agent");

  return (
    <div>
      <header className="border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Agent 实验室</p>
            <h1 className="text-2xl font-semibold tracking-normal">AI 学习助手 Agent 平台</h1>
          </div>
          <div className="inline-flex rounded-lg border bg-white p-1 shadow-sm">
            {modes.map((item) => {
              const Icon = item.icon;
              const active = mode === item.value;

              return (
                <button
                  key={item.value}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition",
                    active ? "bg-primary text-primary-foreground" : "hover:bg-slate-100",
                  )}
                  onClick={() => setMode(item.value)}
                  type="button"
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {mode === "chat" ? <ChatScreen /> : null}
      {mode === "agent" ? <AgentScreen /> : null}
      {mode === "workflow" ? <WorkflowScreen /> : null}
      {mode === "knowledge" ? <KnowledgeScreen /> : null}
      {mode === "memory" ? <MemoryScreen /> : null}
    </div>
  );
}
