"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FileText, Globe2, Library, Loader2, Search, Upload } from "lucide-react";
import type { KnowledgeChunkReference, KnowledgeDocument } from "@agent-lab/shared";
import { Button } from "@/components/ui/button";
import {
  importKnowledgeWebPage,
  listKnowledgeDocuments,
  streamKnowledgeQuery,
  uploadKnowledgeFile,
} from "@/lib/knowledge-api";
import { cn } from "@/lib/utils";

function SourceBadge({ source }: { source: KnowledgeChunkReference }) {
  return (
    <div className="rounded-lg border bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-900">{source.documentTitle}</p>
          <p className="text-xs text-muted-foreground">
            {source.sourceType.toUpperCase()} / 得分 {source.score.toFixed(3)}
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
          {source.sourceType}
        </span>
      </div>
      <p className="mt-3 line-clamp-4 text-sm leading-6 text-slate-700">{source.content}</p>
      {source.sourceUri ? (
        <a
          className="mt-2 inline-flex text-xs font-medium text-primary hover:underline"
          href={source.sourceUri}
          rel="noreferrer"
          target="_blank"
        >
          打开来源
        </a>
      ) : null}
    </div>
  );
}

function DocumentRow({ document }: { document: KnowledgeDocument }) {
  return (
    <div className="rounded-lg border bg-white px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-900">{document.title}</p>
          <p className="text-xs text-muted-foreground">
            {document.sourceType.toUpperCase()} / {document.chunkCount} 个片段
          </p>
        </div>
        <FileText className="h-4 w-4 shrink-0 text-slate-500" />
      </div>
    </div>
  );
}

export function KnowledgeScreen() {
  const abortControllerRef = useRef<AbortController | null>(null);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [question, setQuestion] = useState("知识库里最重要的内容是什么？");
  const [webUrl, setWebUrl] = useState("");
  const [answer, setAnswer] = useState("");
  const [context, setContext] = useState("");
  const [sources, setSources] = useState<KnowledgeChunkReference[]>([]);
  const [isUploading, setUploading] = useState(false);
  const [isImporting, setImporting] = useState(false);
  const [isQuerying, setQuerying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshDocuments = async () => {
    setDocuments(await listKnowledgeDocuments());
  };

  useEffect(() => {
    refreshDocuments().catch((loadError) => {
      setError(loadError instanceof Error ? loadError.message : "加载文档失败");
    });
  }, []);

  const onUpload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("file") as HTMLInputElement | null;
    const file = input?.files?.[0];

    if (!file) {
      setError("请先选择一个 PDF、TXT 或 Markdown 文件。");
      return;
    }

    setUploading(true);
    setError(null);
    try {
      await uploadKnowledgeFile(file);
      input.value = "";
      await refreshDocuments();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "上传失败");
    } finally {
      setUploading(false);
    }
  };

  const onImportWeb = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const url = webUrl.trim();
    if (!url) {
      setError("请先输入网页地址。");
      return;
    }

    setImporting(true);
    setError(null);
    try {
      await importKnowledgeWebPage({ url });
      setWebUrl("");
      await refreshDocuments();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "网页导入失败");
    } finally {
      setImporting(false);
    }
  };

  const onAsk = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = question.trim();
    if (!content || isQuerying) {
      return;
    }

    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();
    setAnswer("");
    setContext("");
    setSources([]);
    setError(null);
    setQuerying(true);

    try {
      await streamKnowledgeQuery({
        request: {
          question: content,
          topK: 4,
          provider: "mock",
        },
        signal: abortControllerRef.current.signal,
        onEvent: (event) => {
          if (event.type === "retrieval") {
            setSources(event.sources);
          }
          if (event.type === "context") {
            setContext(event.content);
          }
          if (event.type === "token") {
            setAnswer(event.content);
          }
          if (event.type === "final") {
            setAnswer(event.content);
            setSources(event.sources);
          }
          if (event.type === "error") {
            setError(event.message);
          }
        },
      });
    } catch (queryError) {
      setError(queryError instanceof Error ? queryError.message : "知识库查询失败");
    } finally {
      setQuerying(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <section className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Library className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">知识库</h2>
            </div>

            <form className="mt-5 space-y-3" onSubmit={onUpload}>
              <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                上传
              </label>
              <input
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                className="block w-full rounded-lg border bg-white px-3 py-2 text-sm"
                name="file"
                type="file"
              />
              <Button className="w-full" disabled={isUploading} type="submit">
                {isUploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                上传
              </Button>
            </form>

            <form className="mt-6 space-y-3" onSubmit={onImportWeb}>
              <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Web
              </label>
              <input
                className="block w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="https://example.com/article"
                value={webUrl}
                onChange={(event) => setWebUrl(event.target.value)}
              />
              <Button className="w-full" disabled={isImporting} type="submit" variant="outline">
                {isImporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Globe2 className="h-4 w-4" />
                )}
                导入
              </Button>
            </form>
          </section>

          <section className="rounded-lg border bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              文档
            </p>
            <div className="mt-3 space-y-3">
              {documents.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">
                  还没有已索引的文档。
                </div>
              ) : (
                documents.map((document) => <DocumentRow key={document.id} document={document} />)
              )}
            </div>
          </section>
        </aside>

        <section className="rounded-lg border bg-white shadow-sm">
          <div className="border-b px-5 py-4">
            <p className="text-sm font-medium text-muted-foreground">RAG 查询</p>
            <h2 className="text-xl font-semibold">结合检索上下文提问</h2>
          </div>

          <div className="grid gap-6 p-5 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="space-y-5">
              <form className="space-y-3" onSubmit={onAsk}>
                <textarea
                  className="min-h-[140px] w-full resize-y rounded-lg border bg-white p-4 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    检索结果、提示词上下文和引用会从 API 流式返回。
                  </p>
                  <Button disabled={isQuerying} type="submit">
                    {isQuerying ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    提问
                  </Button>
                </div>
              </form>

              {error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              ) : null}

              <div className="rounded-lg border bg-slate-50 p-5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  答案
                </p>
                <p
                  className={cn(
                    "mt-3 whitespace-pre-wrap text-sm leading-7",
                    answer ? "text-slate-900" : "text-muted-foreground",
                  )}
                >
                  {answer || "先索引一篇文档，再开始提问。"}
                </p>
              </div>

              <div className="rounded-lg border bg-white p-5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  注入的上下文
                </p>
                <pre className="mt-3 max-h-[260px] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                  {context || "暂无上下文。"}
                </pre>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                来源
              </p>
              <div className="mt-3 space-y-3">
                {sources.length === 0 ? (
                  <div className="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">
                    检索结果会显示在这里。
                  </div>
                ) : (
                  sources.map((source) => <SourceBadge key={source.id} source={source} />)
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
