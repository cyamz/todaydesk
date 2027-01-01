#!/usr/bin/env node
// 用本机 Chrome 无头模式将「I · 沙漏」SVG 矢量渲染为高精度 RGBA PNG 图标：
// - extension/icons/icon16|32|48|128.png（扩展包内图标，满画幅 256 工艺网格缩放）
// - chrome-web-store/icon/store-icon-128x128.png（商店图标：遵循 Google 官方规范，96×96 居中 + 16px 透明留白）
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = resolve(root, "..");
const extIconsDir = join(root, "extension", "icons");
const storeIconDir = join(workspaceRoot, "chrome-web-store", "icon");

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const HOURGLASS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <rect x="0" y="0" width="256" height="256" rx="58" fill="#141413"/>
  <path d="M76 50 A52 52 0 0 0 180 50 Z" fill="#D97757"/>
  <path d="M76 206 A52 52 0 0 1 180 206 Z" fill="#FAF9F5"/>
  <circle cx="128" cy="128" r="14" fill="#D97757"/>
</svg>`;

const STORE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.22"/>
    </filter>
  </defs>
  <g transform="translate(16, 16) scale(0.375)" filter="url(#s)">
    <rect x="0" y="0" width="256" height="256" rx="58" fill="#141413"/>
    <path d="M76 50 A52 52 0 0 0 180 50 Z" fill="#D97757"/>
    <path d="M76 206 A52 52 0 0 1 180 206 Z" fill="#FAF9F5"/>
    <circle cx="128" cy="128" r="14" fill="#D97757"/>
  </g>
</svg>`;

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForDebugger(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await sleep(150);
  }
  throw new Error("Chrome DevTools timeout");
}

function createCDP(wsUrl) {
  return new Promise((resolvePromise, reject) => {
    const ws = new WebSocket(wsUrl);
    let seq = 0;
    const pending = new Map();
    ws.addEventListener("open", () => {
      resolvePromise({
        send(method, params = {}) {
          const id = ++seq;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          ws.close();
        },
      });
    });
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });
    ws.addEventListener("error", reject);
  });
}

async function renderSvgToPng(cdp, svg, size, outPath) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;padding:0;width:${size}px;height:${size}px;background:transparent;overflow:hidden;}
    svg{display:block;width:${size}px;height:${size}px;}
  </style></head><body>${svg}</body></html>`;
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: size,
    height: size,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send("Emulation.setDefaultBackgroundColorOverride", {
    color: { r: 0, g: 0, b: 0, a: 0 },
  });
  await cdp.send("Page.setDocumentContent", {
    frameId: (await cdp.send("Page.getFrameTree")).frameTree.frame.id,
    html,
  });
  await sleep(80);
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    clip: { x: 0, y: 0, width: size, height: size, scale: 1 },
  });
  const buf = Buffer.from(data, "base64");
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  writeFileSync(outPath, buf);
  console.log(`OK ${outPath}  ${w}x${h}  colorType=${buf[25]}  ${buf.length}B`);
}

async function main() {
  mkdirSync(extIconsDir, { recursive: true });
  mkdirSync(storeIconDir, { recursive: true });
  const profileDir = mkdtempSync(join(tmpdir(), "td-icon-chrome-"));
  const port = 9331;
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  try {
    const wsUrl = await waitForDebugger(port);
    const cdp = await createCDP(wsUrl);
    await cdp.send("Page.enable");
    for (const size of [16, 32, 48, 128]) {
      await renderSvgToPng(cdp, HOURGLASS_SVG, size, join(extIconsDir, `icon${size}.png`));
    }
    await renderSvgToPng(cdp, HOURGLASS_SVG, 128, join(storeIconDir, "icon-128-fullbleed.png"));
    await renderSvgToPng(cdp, STORE_ICON_SVG, 128, join(storeIconDir, "store-icon-128x128.png"));
    cdp.close();
  } finally {
    chrome.kill();
    await sleep(300);
    rmSync(profileDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
