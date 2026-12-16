/**
 * 扩展专用构建配置。
 *
 * 与主站 vite.config.ts 的区别：
 * - 不走 TanStack Router，直接以根目录 newtab.html 为唯一入口
 *   （入口必须位于项目根，否则产物会多套一层目录，manifest 找不到 newtab.html）
 * - base 必须是相对路径：扩展页面运行在 chrome-extension://<id>/ 下，绝对路径会 404
 * - 产物目录 dist-extension 即「已解压的扩展程序」目录，可直接上传商店
 *
 * 注意：本文件刻意不引入 dev server 端口配置，沙箱预览仍使用主站配置。
 */
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { existsSync, cpSync } from "fs";
import { join, resolve } from "path";
import { defineConfig, type Plugin } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

/**
 * 构建后把 manifest 与图标补进产物目录。
 *
 * Vite 每次构建都会清空 dist-extension，而 manifest 与图标不在构建管线里，不补的话
 * 产物就不是一份可加载的扩展。放在钩子里而不是单独的脚本，是为了让 build:ext 一条命令
 * 就产出完整目录，watch 模式下每次重建也会自动补上。
 */
function extensionAssets(): Plugin {
  let outDir = "";
  return {
    name: "todaydesk:extension-assets",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      cpSync(resolve(process.cwd(), "extension/manifest.json"), join(outDir, "manifest.json"));
      if (existsSync(resolve(process.cwd(), "extension/icons"))) {
        cpSync(resolve(process.cwd(), "extension/icons"), join(outDir, "icons"), { recursive: true });
      }
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [tailwindcss(), viteReact(), tsConfigPaths(), extensionAssets()],
  build: {
    outDir: "dist-extension",
    assetsDir: "assets",
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      input: resolve(process.cwd(), "newtab.html"),
      output: {
        entryFileNames: "assets/[name].js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
