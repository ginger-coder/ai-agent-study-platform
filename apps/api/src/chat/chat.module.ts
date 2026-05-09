import { forwardRef, Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { AgentModule } from "../agent/agent.module";
import { ChatController } from "./chat.controller";
import { ChatFacadeService } from "./chat.facade";
import { ChatService } from "./chat.service";
import { WorkflowModule } from "../workflow/workflow.module";

@Module({
  controllers: [ChatController],
  imports: [AiModule, forwardRef(() => AgentModule), forwardRef(() => WorkflowModule)],
  providers: [ChatService, ChatFacadeService],
  exports: [ChatService],
})
export class ChatModule {}
