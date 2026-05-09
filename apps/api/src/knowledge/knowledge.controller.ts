import { Body, Controller, Get, Post, Res, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import type {
  KnowledgeQueryRequest,
  KnowledgeQueryStreamEvent,
  KnowledgeUploadResponse,
  KnowledgeWebRequest,
} from "@agent-lab/shared";
import type { UploadedKnowledgeFile } from "./document-loader.service";
import { KnowledgeService } from "./knowledge.service";

@Controller("knowledge")
export class KnowledgeController {
  constructor(private readonly knowledgeService: KnowledgeService) {}

  @Get("documents")
  documents() {
    return {
      data: this.knowledgeService.listDocuments(),
    };
  }

  @Post("upload")
  @UseInterceptors(FileInterceptor("file"))
  async upload(@UploadedFile() file: UploadedKnowledgeFile): Promise<KnowledgeUploadResponse> {
    if (!file) {
      throw new Error("文件是必填项。");
    }

    return {
      document: await this.knowledgeService.ingestUpload(file),
    };
  }

  @Post("web")
  async web(@Body() body: KnowledgeWebRequest): Promise<KnowledgeUploadResponse> {
    return {
      document: await this.knowledgeService.ingestWebPage(body.url),
    };
  }

  @Post("query")
  async query(@Body() body: KnowledgeQueryRequest, @Res() response: Response) {
    response.status(200);
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");
    response.flushHeaders?.();

    const writeEvent = (event: KnowledgeQueryStreamEvent) => {
      response.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      for await (const event of this.knowledgeService.answerQuestion(
        body.question,
        body.topK,
        body.provider,
      )) {
        writeEvent(event);
      }
    } catch (error) {
      writeEvent({
        type: "error",
        message: error instanceof Error ? error.message : "未知的知识库查询错误",
      });
    } finally {
      response.end();
    }
  }
}
