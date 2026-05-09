import { Injectable } from "@nestjs/common";

export type DateInput = {
  timezone?: string;
};

@Injectable()
export class DateTool {
  run(input: DateInput): string {
    const timezone = input.timezone ?? "Asia/Shanghai";
    const now = new Date();

    const longDate = new Intl.DateTimeFormat("zh-CN", {
      dateStyle: "full",
      timeStyle: "long",
      timeZone: timezone,
    }).format(now);

    return `当前 ${timezone} 的时间：${longDate}（${now.toISOString()}）`;
  }
}
