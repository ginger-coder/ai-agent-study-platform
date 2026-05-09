import type {
  ChatProviderName,
  KnowledgeChunkReference,
  KnowledgeDocument,
  KnowledgeSourceType,
} from "@agent-lab/shared";

export type LoadedDocument = {
  title: string;
  sourceType: KnowledgeSourceType;
  sourceUri?: string;
  content: string;
};

export type KnowledgeChunk = KnowledgeChunkReference & {
  vector: number[];
};

export type VectorSearchResult = KnowledgeChunkReference;

export type RagAnswerOptions = {
  provider?: ChatProviderName;
};

export type IndexedDocument = KnowledgeDocument & {
  chunks: KnowledgeChunk[];
};
