import { Body, Controller, Post, Res } from "@nestjs/common";
import type { Response } from "express";
import type { ChatAssistantEvent, ChatRequest } from "@agent-lab/shared";
import { ChatFacadeService } from "./chat.facade";

@Controller()
export class ChatController {
  constructor(private readonly chatFacadeService: ChatFacadeService) {}

  @Post("chat")
  async chat(@Body() body: ChatRequest, @Res() response: Response) {
    response.status(200);
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.flushHeaders?.();

    const writeEvent = (event: ChatAssistantEvent) => {
      response.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      for await (const event of this.chatFacadeService.streamChat(body)) {
        writeEvent(event);
      }
    } catch (error) {
      writeEvent({
        type: "error",
        message: error instanceof Error ? error.message : "未知的对话错误",
      });
    } finally {
      response.end();
    }
  }
}
