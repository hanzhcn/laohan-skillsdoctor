import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "laohan-skillsdoctor — AI Agent Skills 体检仪表盘",
  description:
    "本地只读扫描 Claude Code / Codex / Antigravity 等宿主技能目录，自动分类来源、排查断链/漂移/副本污染，并核验宿主可见与真实调用证据。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh" suppressHydrationWarning>
      <body className="antialiased">{children}</body>
    </html>
  );
}
