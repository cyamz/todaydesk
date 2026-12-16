// 扩展 newtab.html 的独立入口：不经过 TanStack Router，直接挂载新标签页应用。
// 主站预览走 src/routes/index.tsx，两条入口渲染同一个 <NewTab />，保证所见即所得。
import React from "react";
import ReactDOM from "react-dom/client";
import { ThemeProvider } from "next-themes";
import { NewTab } from "./components/NewTab";
import { Toaster } from "@/components/ui/sonner";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="todaydesk.theme">
      <NewTab />
      {/* QuickLinks 的新增/删除反馈依赖 sonner，扩展入口必须挂载 Toaster */}
      <Toaster />
    </ThemeProvider>
  </React.StrictMode>,
);
