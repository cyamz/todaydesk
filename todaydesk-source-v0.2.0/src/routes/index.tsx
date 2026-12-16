// 主站预览入口：渲染与扩展完全相同的 NewTab，便于在浏览器里调样式。
// 真实扩展走 extension/newtab.html → src/newtab-main.tsx，不经过路由。
import { createFileRoute } from "@tanstack/react-router";
import { NewTab } from "@/components/NewTab";

export const Route = createFileRoute("/")({
  component: NewTab,
});
