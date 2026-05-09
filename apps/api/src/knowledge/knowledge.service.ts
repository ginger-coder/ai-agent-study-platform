import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type {
  ChatProviderName,
  KnowledgeChunkReference,
  KnowledgeDocument,
  KnowledgeQueryStreamEvent,
} from "@agent-lab/shared";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { LangChainService } from "../ai/langchain.service";
import { DocumentLoaderService, type UploadedKnowledgeFile } from "./document-loader.service";
import { EmbeddingService } from "./embedding.service";
import type { IndexedDocument, LoadedDocument } from "./knowledge.types";
import { TextSplitterService } from "./text-splitter.service";
import { VectorStoreService } from "./vector-store.service";

@Injectable()
export class KnowledgeService {
  private readonly documents = new Map<string, IndexedDocument>();

  constructor(
    private readonly documentLoader: DocumentLoaderService,
    private readonly textSplitter: TextSplitterService,
    private readonly embeddingService: EmbeddingService,
    private readonly vectorStore: VectorStoreService,
    private readonly langChainService: LangChainService,
  ) {}

  listDocuments(): KnowledgeDocument[] {
    return [...this.documents.values()].map((document) => this.toKnowledgeDocument(document));
  }

  async search(question: string, topK = 4): Promise<KnowledgeChunkReference[]> {
    const normalizedQuestion = question.trim();
    if (!normalizedQuestion) {
      return [];
    }

    const queryVector = await this.embeddingService.embed(normalizedQuestion);
    return this.vectorStore.search(queryVector, topK);
  }

  async ingestUpload(file: UploadedKnowledgeFile): Promise<KnowledgeDocument> {
    return this.indexDocument(await this.documentLoader.loadUploadedFile(file));
  }

  async ingestWebPage(url: string): Promise<KnowledgeDocument> {
    return this.indexDocument(await this.documentLoader.loadWebPage(url));
  }

  async *answerQuestion(
    question: string,
    topK = 4,
    provider?: ChatProviderName,
  ): AsyncGenerator<KnowledgeQueryStreamEvent> {
    const normalizedQuestion = question.trim();
    if (!normalizedQuestion) {
      yield {
        type: "error",
        message: "问题是必填项。",
      };
      return;
    }

    const sources = await this.search(normalizedQuestion, topK);
    const context = sources
      .map((source, index) => `[${index + 1}] ${source.documentTitle}\n${source.content}`)
      .join("\n\n");

    yield {
      type: "retrieval",
      query: normalizedQuestion,
      sources,
    };

    yield {
      type: "context",
      content: context || "没有找到匹配的知识片段。",
    };

    if ((provider ?? "mock") === "mock") {
      const localAnswer = this.buildLocalAnswer(normalizedQuestion, sources);
      yield* this.streamAnswer(localAnswer, sources);
      return;
    }

    const model = this.langChainService.createChatModel(provider, 0.2);
    if (!model) {
      const localAnswer = this.buildLocalAnswer(normalizedQuestion, sources);
      yield* this.streamAnswer(localAnswer, sources);
      return;
    }

    const prompt = ChatPromptTemplate.fromMessages([
      [
        "system",
        [
          "你是一名 RAG 学习助手。",
          "只根据给定的上下文回答。",
          "如果上下文不足，要明确说明。",
          "如果能引用来源，请在回答中标明来源编号。",
        ].join(" "),
      ],
      [
        "human",
        ["问题：{question}", "检索到的上下文：", "{context}", "来源数量：{sourceCount}"].join("\n"),
      ],
    ]);

    const chain = prompt.pipe(model).pipe(new StringOutputParser());

    const answer = await chain.invoke({
      question: normalizedQuestion,
      context: context || "没有找到匹配的知识片段。",
      sourceCount: String(sources.length),
    });

    const finalContent =
      typeof answer === "string" && answer.trim().length > 0
        ? answer.trim()
        : this.buildLocalAnswer(normalizedQuestion, sources);
    yield* this.streamAnswer(finalContent, sources);
  }

  private async indexDocument(document: LoadedDocument): Promise<KnowledgeDocument> {
    const chunks = this.textSplitter.split(document.content);

    if (chunks.length === 0) {
      throw new Error("无法从该文档中提取可用文本内容。");
    }

    const documentId = randomUUID();
    const createdAt = new Date().toISOString();
    const vectors = await this.embeddingService.embedMany(chunks);
    const indexedChunks = chunks.map((content, index) => ({
      id: randomUUID(),
      documentId,
      documentTitle: document.title,
      sourceType: document.sourceType,
      sourceUri: document.sourceUri,
      content,
      score: 1,
      vector: vectors[index],
    }));

    const indexedDocument: IndexedDocument = {
      id: documentId,
      title: document.title,
      sourceType: document.sourceType,
      sourceUri: document.sourceUri,
      chunkCount: indexedChunks.length,
      createdAt,
      chunks: indexedChunks,
    };

    this.documents.set(documentId, indexedDocument);
    await this.vectorStore.upsert(indexedChunks, this.embeddingService.size);

    return this.toKnowledgeDocument(indexedDocument);
  }

  private toKnowledgeDocument(document: IndexedDocument): KnowledgeDocument {
    return {
      id: document.id,
      title: document.title,
      sourceType: document.sourceType,
      sourceUri: document.sourceUri,
      chunkCount: document.chunkCount,
      createdAt: document.createdAt,
    };
  }

  private buildLocalAnswer(question: string, sources: Array<{ content: string }>): string {
    if (sources.length === 0) {
      return `没有为以下问题找到相关知识库内容：${question}`;
    }

    return [
      `问题：${question}`,
      "基于检索上下文的回答：",
      sources.map((source, index) => `[${index + 1}] ${source.content}`).join("\n\n"),
    ].join("\n\n");
  }

  private async *streamAnswer(
    content: string,
    sources: KnowledgeChunkReference[],
  ): AsyncGenerator<KnowledgeQueryStreamEvent> {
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

    yield {
      type: "final",
      content,
      sources,
    };
  }
}
