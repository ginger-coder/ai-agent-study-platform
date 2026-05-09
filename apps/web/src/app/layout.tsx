import type { Metadata } from "next";
import type { ReactNode } from "react";
import { appConfig } from "@agent-lab/shared";
import { QueryProvider } from "@/components/providers/query-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: appConfig.shortName,
  description: "一个从零开始学习 AI Agent 开发的平台。",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
