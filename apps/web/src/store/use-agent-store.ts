import { create } from "zustand";
import type { AgentStreamEvent } from "@agent-lab/shared";

type AgentStore = {
  input: string;
  isStreaming: boolean;
  error: string | null;
  events: AgentStreamEvent[];
  finalAnswer: string;
  setInput: (input: string) => void;
  pushEvent: (event: AgentStreamEvent) => void;
  setStreaming: (isStreaming: boolean) => void;
  setError: (error: string | null) => void;
  setFinalAnswer: (finalAnswer: string) => void;
  reset: () => void;
};

export const useAgentStore = create<AgentStore>((set) => ({
  input: "",
  isStreaming: false,
  error: null,
  events: [],
  finalAnswer: "",
  setInput: (input) => set({ input }),
  pushEvent: (event) =>
    set((state) => ({
      events: [...state.events, event],
    })),
  setStreaming: (isStreaming) => set({ isStreaming }),
  setError: (error) => set({ error }),
  setFinalAnswer: (finalAnswer) => set({ finalAnswer }),
  reset: () => set({ input: "", isStreaming: false, error: null, events: [], finalAnswer: "" }),
}));
