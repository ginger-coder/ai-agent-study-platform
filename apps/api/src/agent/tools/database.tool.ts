import { Injectable } from "@nestjs/common";

export type DatabaseInput = {
  query: string;
};

@Injectable()
export class DatabaseTool {
  async run(input: DatabaseInput): Promise<string> {
    try {
      const { PrismaClient } = await import("@prisma/client");
      const prisma = new PrismaClient();

      try {
        const databaseInfo = (await prisma.$queryRawUnsafe(
          "SELECT current_database()::text AS database, current_schema()::text AS schema, NOW() AS now",
        )) as Array<{ database: string; schema: string; now: Date }>;

        const tables = (await prisma.$queryRawUnsafe(
          "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
        )) as Array<{ table_name: string }>;

        const tableList =
          tables.length > 0
            ? tables.map((table: { table_name: string }) => table.table_name).join(", ")
            : "没有公开表";

        return [
          `数据库查询：${input.query}`,
          `数据库：${databaseInfo[0]?.database ?? "未知"}`,
          `模式：${databaseInfo[0]?.schema ?? "未知"}`,
          `当前时间：${databaseInfo[0]?.now?.toISOString() ?? "未知"}`,
          `公开表：${tableList}`,
        ].join("\n");
      } finally {
        await prisma.$disconnect();
      }
    } catch (error) {
      return `数据库工具无法查询 PostgreSQL：${
        error instanceof Error ? error.message : "未知错误"
      }`;
    }
  }
}
