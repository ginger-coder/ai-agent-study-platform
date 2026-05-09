import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config as loadEnv } from "dotenv";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

const envCandidates = [
  resolve(process.cwd(), ".env"),
  resolve(process.cwd(), "..", ".env"),
  resolve(process.cwd(), "..", "..", ".env"),
];

for (const envPath of envCandidates) {
  if (existsSync(envPath)) {
    // 按当前工作区布局加载第一个匹配的环境文件。
    // 这样应用在 `apps/api` 和仓库根目录两种启动方式下都能正常运行。
    loadEnv({ path: envPath, override: false });
  }
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const port = Number(process.env.PORT ?? 3001);

  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
    credentials: true,
  });

  await app.listen(port);
}

void bootstrap();
