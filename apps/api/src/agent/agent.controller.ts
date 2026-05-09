import { Body, Controller, Post, Res } from "@nestjs/common";
import type { Response } from "express";
import type { AgentRequest, AgentStreamEvent } from "@agent-lab/shared";
import { AgentService } from "./agent.service";

@Controller()
export class AgentController {
  constructor(private readonly agentService: AgentService) {}

  @Post("agent/execute")
  async execute(@Body() body: AgentRequest, @Res() response: Response) {
    response.status(200);
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.flushHeaders?.();

    const writeEvent = (event: AgentStreamEvent) => {
      response.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      for await (const event of this.agentService.execute(body)) {
        writeEvent(event);
      }
    } catch (error) {
      writeEvent({
        type: "error",
        message: error instanceof Error ? error.message : "未知的 Agent 错误",
      });
    } finally {
      response.end();
    }
  }
}
