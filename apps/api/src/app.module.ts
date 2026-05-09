import { Module } from "@nestjs/common";
import { AgentModule } from "./agent/agent.module";
import { AppController } from "./app.controller";
import { ChatModule } from "./chat/chat.module";
import { KnowledgeModule } from "./knowledge/knowledge.module";
import { MemoryModule } from "./memory/memory.module";
import { WorkflowModule } from "./workflow/workflow.module";

@Module({
  controllers: [AppController],
  imports: [ChatModule, AgentModule, KnowledgeModule, MemoryModule, WorkflowModule],
})
export class AppModule {}
