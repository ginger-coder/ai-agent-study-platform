import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { AgentController } from "./agent.controller";
import { AgentService } from "./agent.service";
import { CalculatorTool } from "./tools/calculator.tool";
import { DatabaseTool } from "./tools/database.tool";
import { DateTool } from "./tools/date.tool";
import { SearchTool } from "./tools/search.tool";

@Module({
  controllers: [AgentController],
  imports: [AiModule],
  providers: [AgentService, CalculatorTool, SearchTool, DateTool, DatabaseTool],
  exports: [AgentService],
})
export class AgentModule {}
