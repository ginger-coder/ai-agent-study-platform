import { Module, forwardRef } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { ChatModule } from "../chat/chat.module";
import { KnowledgeModule } from "../knowledge/knowledge.module";
import { MemoryModule } from "../memory/memory.module";
import { PlannerAgent } from "./agents/planner.agent";
import { ResearchAgent } from "./agents/research.agent";
import { WriterAgent } from "./agents/writer.agent";
import { WorkflowController } from "./workflow.controller";
import { WorkflowService } from "./workflow.service";

@Module({
  controllers: [WorkflowController],
  imports: [AiModule, forwardRef(() => ChatModule), KnowledgeModule, MemoryModule],
  providers: [WorkflowService, PlannerAgent, ResearchAgent, WriterAgent],
  exports: [WorkflowService],
})
export class WorkflowModule {}
