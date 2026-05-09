import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { DocumentLoaderService } from "./document-loader.service";
import { EmbeddingService } from "./embedding.service";
import { KnowledgeController } from "./knowledge.controller";
import { KnowledgeService } from "./knowledge.service";
import { TextSplitterService } from "./text-splitter.service";
import { VectorStoreService } from "./vector-store.service";

@Module({
  controllers: [KnowledgeController],
  imports: [AiModule],
  providers: [
    KnowledgeService,
    DocumentLoaderService,
    TextSplitterService,
    EmbeddingService,
    VectorStoreService,
  ],
  exports: [KnowledgeService],
})
export class KnowledgeModule {}
