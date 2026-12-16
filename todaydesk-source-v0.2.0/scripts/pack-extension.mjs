#!/usr/bin/env node
// 扩展打包 + 上架前自检。
// 流程：构建产物（manifest 与图标由 vite.extension.config.ts 的钩子补齐）→ 校验清单与远程代码 → 产出可直接上传的 zip。
// 用法：pnpm pack:ext
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = join(root, "dist-extension");
const outDir = join(root, "artifacts");

const errors = [];
const warnings = [];

function step(title) {
  console.log(`\n\x1b[36m▸ ${title}\x1b[0m`);
}

// 1. 构建扩展页面
step("构建 newtab 页面");
const viteBin = join(root, "node_modules/vite/bin/vite.js");
const build = spawnSync(process.execPath, [viteBin, "build", "--config", "vite.extension.config.ts"], {
  cwd: root,
  stdio: "inherit",
});
if (build.status !== 0) {
  console.error("\n\x1b[31m✗ 构建失败，已终止打包\x1b[0m");
  process.exit(1);
}

// 2. 上架前校验
step("校验清单与产物");
let manifest = null;
try {
  manifest = JSON.parse(readFileSync(join(distDir, "manifest.json"), "utf8"));
} catch (error) {
  errors.push(`manifest.json 解析失败：${error.message}`);
}

if (manifest) {
  if (manifest.manifest_version !== 3) errors.push("manifest_version 必须是 3（商店仅接受 MV3）");
  if (!manifest.version) errors.push("缺少 version 字段");
  if (!manifest.description) errors.push("缺少 description 字段");

  const page = manifest.chrome_url_overrides?.newtab;
  if (!page) {
    errors.push("缺少 chrome_url_overrides.newtab，扩展不会接管新标签页");
  } else if (!existsSync(join(distDir, page))) {
    errors.push(`入口页面不存在：${page}`);
  }

  for (const [size, iconPath] of Object.entries(manifest.icons ?? {})) {
    const abs = join(distDir, iconPath);
    if (!existsSync(abs)) {
      errors.push(`图标缺失：${size}px → ${iconPath}`);
      continue;
    }
    const png = readFileSync(abs);
    if (png.length < 8 || png[1] !== 0x50 || png[2] !== 0x4e) {
      errors.push(`图标不是有效 PNG：${iconPath}`);
    }
    // IHDR 宽高位于第 16-23 字节
    const w = png.readUInt32BE(16);
    const h = png.readUInt32BE(20);
    if (w !== Number(size) || h !== Number(size)) {
      errors.push(`图标尺寸不符：${iconPath} 实际 ${w}x${h}，声明 ${size}x${size}`);
    }
  }

  // storage 用于随 Google 账号同步配置，不触发安装提示，不在追问名单里
  const risky = ["tabs", "history", "bookmarks", "management", "clipboardRead", "clipboardWrite", "<all_urls>", "webRequest"];
  const declared = [
    ...(manifest.permissions ?? []),
    ...(manifest.host_permissions ?? []),
    ...(manifest.optional_host_permissions ?? []),
  ];
  const hit = declared.filter((p) => risky.includes(p));
  if (hit.length) warnings.push(`声明了非必要权限，审核易追问用途：${hit.join(", ")}`);

  const csp = manifest.content_security_policy?.extension_pages;
  if (csp && /https?:\/\//.test(csp)) warnings.push("CSP 允许远程脚本，MV3 会直接拒绝");
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const abs = join(dir, name);
    return statSync(abs).isDirectory() ? walk(abs) : [abs];
  });
}

const files = walk(distDir);
for (const file of files.filter((f) => /\.(js|html)$/.test(f))) {
  const rel = file.slice(distDir.length + 1);
  const text = readFileSync(file, "utf8");
  if (/\beval\s*\(/.test(text)) errors.push(`${rel} 含 eval()，MV3 禁止动态代码`);
  if (/new\s+Function\s*\(/.test(text)) errors.push(`${rel} 含 new Function()，MV3 禁止动态代码`);
  if (/<script[^>]+\bsrc=["']https?:/i.test(text)) errors.push(`${rel} 引用远程脚本，商店会拒绝`);
  if (/\bdocument\.write\s*\(/.test(text)) warnings.push(`${rel} 使用 document.write`);
}

const totalBytes = files.reduce((sum, f) => sum + statSync(f).size, 0);
console.log(`  产物文件 ${files.length} 个，合计 ${(totalBytes / 1024).toFixed(1)} KB`);

for (const w of warnings) console.log(`\n\x1b[33m⚠ ${w}\x1b[0m`);
if (errors.length) {
  console.log(`\n\x1b[31m✗ 自检未通过（${errors.length} 项），未打包：\x1b[0m`);
  for (const e of errors) console.log(`  - ${e}`);
  process.exit(1);
}

// 3. 产出 zip。自检通过后才打包：先打包再判定的话，校验失败也会留下一个能上传的压缩包
step("打包 zip");
mkdirSync(outDir, { recursive: true });
const zipName = `todaydesk-extension-v${manifest?.version ?? "0.0.0"}.zip`;
const zipPath = join(outDir, zipName);
if (existsSync(zipPath)) rmSync(zipPath);
let zip = spawnSync("zip", ["-r", "-X", "-q", zipPath, "."], { cwd: distDir, stdio: "inherit" });
if (zip.error?.code === "ENOENT") {
  // Windows 自带 PowerShell 的 Compress-Archive，不依赖 Git Bash 里的 zip。
  const q = (s) => "'" + s.replaceAll("'", "''") + "'";
  zip = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference='Stop'; Compress-Archive -Path " + q(join(distDir, "*")) + " -DestinationPath " + q(zipPath) + " -Force"],
    { stdio: "inherit" },
  );
}
if (zip.status !== 0) {
  console.error("\n\x1b[31m✗ zip 打包失败，请确认系统有 zip 命令或 PowerShell Compress-Archive\x1b[0m");
  process.exit(1);
}

console.log(`\n\x1b[32m✓ 自检通过\x1b[0m`);
console.log(`  已解压扩展目录：${distDir}`);
console.log(`  上传用压缩包：  ${zipPath}`);
console.log("\n本地试用：chrome://extensions → 开发者模式 → 加载已解压的扩展程序 → 选择上面的目录");
console.log("上架提交：在开发者后台上传该 zip（manifest.json 必须位于压缩包根目录，本脚本已保证）\n");
