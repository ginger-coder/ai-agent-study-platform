import { Body, Controller, Post, Res } from "@nestjs/common";
import type { Response } from "express";
import type { WorkflowRequest, WorkflowStreamEvent } from "@agent-lab/shared";
import { WorkflowService } from "./workflow.service";

@Controller()
export class WorkflowController {
  constructor(private readonly workflowService: WorkflowService) {}

  @Post("workflow/run")
  async run(@Body() body: WorkflowRequest, @Res() response: Response) {
    response.status(200);
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.flushHeaders?.();

    const writeEvent = (event: WorkflowStreamEvent) => {
      response.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      for await (const event of this.workflowService.run(body)) {
        writeEvent(event);
      }
    } catch (error) {
      writeEvent({
        type: "error",
        stage: "workflow",
        message: error instanceof Error ? error.message : "未知的工作流错误",
      });
    } finally {
      response.end();
    }
  }
}
