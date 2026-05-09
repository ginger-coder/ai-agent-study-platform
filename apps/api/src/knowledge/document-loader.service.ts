import { Injectable } from "@nestjs/common";
import { PDFParse } from "pdf-parse";
import type { LoadedDocument } from "./knowledge.types";

export type UploadedKnowledgeFile = {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
};

@Injectable()
export class DocumentLoaderService {
  async loadUploadedFile(file: UploadedKnowledgeFile): Promise<LoadedDocument> {
    const title = this.normalizeFileName(file.originalname);
    const isPdf = file.mimetype === "application/pdf" || title.toLowerCase().endsWith(".pdf");
    const isText =
      file.mimetype.startsWith("text/") ||
      title.toLowerCase().endsWith(".txt") ||
      title.toLowerCase().endsWith(".md");

    if (isPdf) {
      return {
        title,
        sourceType: "pdf",
        content: await this.extractPdfText(file.buffer),
      };
    }

    if (isText) {
      return {
        title,
        sourceType: "txt",
        content: this.normalizeText(file.buffer.toString("utf8")),
      };
    }

    throw new Error("当前阶段仅支持 PDF、TXT 和 Markdown 上传。");
  }

  async loadWebPage(url: string): Promise<LoadedDocument> {
    const parsedUrl = new URL(url);
    const response = await fetch(parsedUrl.toString(), {
      headers: {
        "User-Agent": "AgentLabRAG/0.1",
      },
    });

    if (!response.ok) {
      throw new Error(`网页加载失败，HTTP 状态码 ${response.status}`);
    }

    const html = await response.text();
    const title = this.extractHtmlTitle(html) ?? parsedUrl.hostname;

    return {
      title,
      sourceType: "web",
      sourceUri: parsedUrl.toString(),
      content: this.normalizeText(this.stripHtml(html)),
    };
  }

  private async extractPdfText(buffer: Buffer): Promise<string> {
    const parser = new PDFParse({ data: buffer });

    try {
      const result = await parser.getText();
      const text = this.normalizeText(result.text);

      if (!text) {
        throw new Error("该 PDF 中没有可选中文本。扫描版 PDF 需要后续接入 OCR。");
      }

      return text;
    } finally {
      await parser.destroy();
    }
  }

  private extractHtmlTitle(html: string): string | null {
    const match = html.match(/<title[^>]*>(.*?)<\/title>/is);
    return match?.[1] ? this.normalizeText(this.decodeHtml(match[1])) : null;
  }

  private stripHtml(html: string): string {
    return this.decodeHtml(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " "),
    );
  }

  private decodeHtml(input: string): string {
    return input
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  private normalizeText(input: string): string {
    return input.replace(/\s+/g, " ").trim();
  }

  private normalizeFileName(fileName: string): string {
    const decoded = Buffer.from(fileName, "latin1").toString("utf8");
    const looksLikeMojibake = /[\u00c0-\u00ff]/.test(fileName);
    const decodedHasCjk = /[\u4e00-\u9fff]/.test(decoded);

    if (looksLikeMojibake && decodedHasCjk && !decoded.includes("\uFFFD")) {
      return decoded;
    }

    return fileName;
  }
}
