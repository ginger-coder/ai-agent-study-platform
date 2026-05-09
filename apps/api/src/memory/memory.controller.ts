import { Body, Controller, Get, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import type {
  MemoryChatRequest,
  MemoryChatStreamEvent,
  MemoryFactRequest,
} from "@agent-lab/shared";
import { MemoryService } from "./memory.service";

@Controller("memory")
export class MemoryController {
  constructor(private readonly memoryService: MemoryService) {}

  @Get("snapshot")
  snapshot(@Query("userId") userId?: string) {
    return {
      data: this.memoryService.getSnapshot(userId),
    };
  }

  @Post("facts")
  addFact(@Body() body: MemoryFactRequest) {
    return {
      data: this.memoryService.addManualFact(body.content, body.userId),
    };
  }

  @Post("chat")
  async chat(@Body() body: MemoryChatRequest, @Res() response: Response) {
    response.status(200);
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.flushHeaders?.();

    const writeEvent = (event: MemoryChatStreamEvent) => {
      response.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      for await (const event of this.memoryService.chat(body)) {
        writeEvent(event);
      }
    } catch (error) {
      writeEvent({
        type: "error",
        message: error instanceof Error ? error.message : "未知的记忆对话错误",
      });
    } finally {
      response.end();
    }
  }
}
