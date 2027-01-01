# 「朝夕 · 效率新标签页」Chrome Web Store 上架全套资料与操作指南

> 适用版本：**v1.0.0**（已换用 **I · 沙漏** 图标、已剥离本地开发 `key`、已校验零远程代码）
> 正式扩展 ID：`amgoeifjdkbbiooinfejlnenofikmgkc`
> 开发者后台：<https://chrome.google.com/webstore/devconsole>

---

## 一、已准备好的文件清单

| 类别 | 文件路径 | 规格 / 说明 |
|---|---|---|
| 上传程序包 | `todaydesk-source-v0.2.0/artifacts/todaydesk-cws-v1.0.0.zip`（同时备份在 `chrome-web-store/todaydesk-cws-v1.0.0.zip`） | MV3 压缩包，`manifest.json` 位于根目录，已剥离本地开发 `key` |
| 商店图标 | `chrome-web-store/icon/store-icon-128x128.png` | `128×128` RGBA PNG（遵循 Google 规范：96×96 居中 + 16px 透明留白） |
| 截图 1（全景工作台） | `chrome-web-store/screenshots/01-dashboard-overview.png` | `1280×800` 24-bit 不透明 RGB PNG |
| 截图 2（日程与专注） | `chrome-web-store/screenshots/02-todo-focus-calendar.png` | `1280×800` 24-bit 不透明 RGB PNG |
| 截图 3（指挥官工作台） | `chrome-web-store/screenshots/03-commander-workbench.png` | `1280×800` 24-bit 不透明 RGB PNG |
| 截图 4（布局/金句/翻译） | `chrome-web-store/screenshots/04-layout-quotes-translate.png` | `1280×800` 24-bit 不透明 RGB PNG |
| 截图 5（壁纸/时钟/同步） | `chrome-web-store/screenshots/05-personalization-profiles.png` | `1280×800` 24-bit 不透明 RGB PNG |
| 小型宣传磁贴（强烈建议上传） | `chrome-web-store/promo/promo-small-440x280.png` | `440×280` 24-bit 不透明 RGB PNG（不上传会被商店降低搜索排序） |
| 精选宣传磁贴（可选） | `chrome-web-store/promo/promo-marquee-1400x560.png` | `1400×560` 24-bit 不透明 RGB PNG |
| 公开隐私政策页 | `docs/privacy.html` | 中英双语单文件网页，可直接通过 GitHub Pages 发布 |

---

## 二、第一步：发布公开隐私政策 URL（2 分钟）

Chrome Web Store 强制要求填写一个**公网可直接访问**的隐私政策网址。仓库里已经准备好中英双语网页 `docs/privacy.html`，最省事的方式是直接用你现有的 GitHub 仓库开启 GitHub Pages（免费、境外直连无需 ICP 备案）：

1. 提交并推送 `docs/privacy.html` 到 `main` 分支：
   ```bash
   git add docs/privacy.html
   git commit -m "docs: add bilingual Chrome Web Store privacy policy"
   git push
   ```
2. 打开 GitHub 仓库 `https://github.com/cyamz/todaydesk` → **Settings** → **Pages**：
   - **Source**：`Deploy from a branch`
   - **Branch**：`main`，目录选 **`/docs`** → 点 **Save**
3. 等待 1–2 分钟，浏览器打开确认可正常访问：
   `https://cyamz.top/todaydesk/privacy.html`
   （也可用语雀公开文档或 Notion 公开页粘贴其中文本作为替代。）

---

## 三、第二步：上传程序包（Package 标签页）

1. 在开发者后台点击 **「新建内容（New Item）」**。
2. 上传 **`chrome-web-store/todaydesk-cws-v1.0.0.zip`**（切勿打包外层文件夹；本包已自动校验根目录即 `manifest.json`）。
3. **关于 `key` 字段的重要说明**：
   - Chrome Web Store 首次创建条目时不允许 `manifest.json` 携带自定义 `key`，本次打包已自动剥离。
   - 上传成功后，商店会为你分配正式的扩展 ID。如果你希望以后本机「加载已解压的扩展程序」也固定使用这个正式 ID，可在后台 **Package → 查看公钥（View public key）** 复制公钥并替换回 `todaydesk-source-v0.2.0/extension/manifest.json` 的 `key` 字段（后续迭代打包可用 `node scripts/pack-extension.mjs --keep-key`）。

---

## 四、第三步：填写商品详情（Store Listing 标签页）

### 4.1 简体中文文案（主语言）

- **商品名称（Title，≤75 字符，默认读取自 manifest）**
  ```text
  朝夕 · 效率新标签页
  ```

- **简短说明（Summary，≤132 字符，当前 84 字符）**
  ```text
  把新标签页变成今天的一页：指挥官工作台、快捷入口、快捷翻译、今日待办、农历日历、每周总结、番茄专注、每日金句与自定义壁纸，支持自由布局与多套配置，可随 Google 账号同步。
  ```

- **详细说明（Description，直接复制粘贴；请将末尾隐私政策链接替换为实际 URL）**
  ```text
  朝夕把每天打开次数最多的新标签页，换成一个真正克制、顺手、能帮你稳住节奏的效率工作台。

  【核心功能】
  · 指挥官工作台 —— 同一时间只养一条「唯一主线」，按分类（选题 / Skill / 工具 / 学习，均可自定义）展开专属内容块模板、清单进度条与推进记录，支持一键复制续接 Prompt 或直接启动专注计时；「捕获箱」负责接住突发念头，手痒条目自动折叠进入冷静期（可自定义 1–168 小时），刚需条目不受限制；顶部「状态带」实时显示宵禁倒计时、每日运动连续打卡天数与主线进度；「指挥官手册」抽屉随时存放个人心法、红线与复盘。
  · 快捷入口 —— 清晰的磁贴网格，支持拖拽排序、增删改名，也支持添加 chrome://extensions 等 Chrome 内置页面；智能加载站点图标并在离线时回退为清爽的首字母色块。
  · 快捷翻译 —— 双框实时双向互译，内置 8 种常用语言并可按需添加俄、葡、意、阿、泰、越等 12 种扩展语言；接入 6 个免费公开接口自动容错切换，免 API Key，一键互换方向与复制。
  · 今日待办 —— 聚焦今天要完成的事，勾选后自动沉底，双击原地编辑；更早日期未完成的条目单独汇总并支持一键「移到今天」；往期已完成按日期归档回看。
  · 农历与节假日日历 —— 内置 2026、2027 年中国法定节假日与调休上班角标、农历与二十四节气；点选任意历史或未来日期即可补记待办、一句话备注与专注段数，并支持按月 / 按年导出 CSV。
  · 每周总结 —— 按自然周汇总任务完成率、专注段数、最忙一天与每日备注，提醒捕获箱待评审条目，一键下载本周 CSV 总结。
  · 专注计时（番茄钟） —— 15 / 25 / 30 / 45 / 60 分钟多档专注与休息时长，基于时间戳校准，切换后台标签页不漂移；自动绘制近 7 天专注趋势柱状图，与主线聚光灯一键联动。
  · 每日一句 —— 页眉时钟旁的一句古诗词或世界名言，内置 1,103 条 7 语精选摘句（含创作背景、诗人当时年龄、解析与英文悬停中文译文），完全离线可用；也可按需订阅词霸每日一句、今日诗词、一言诗词、Sagius、格言双语或日语句集，并支持自定义定时刷新频率。
  · 自由布局与深度个性化 —— 12 栏瀑布流卡片板支持自由拖拽排序与「窄 / 宽 / 整行」三档宽度切换，并可保存自己的默认版式；内置 5 套离线渐变壁纸，支持上传本地图片或视频（最高 512 MB）作背景，或订阅必应每日 / Wallhaven / Lorem Picsum / 维基每日图片；提供浅色/深色主题、黑/白玻璃框体、4 档毛玻璃模糊与 8 种时钟艺术样式（简约、霓虹、极光渐变、空心描边、手写花体、古典鎏金、复古液晶、波普立体）。
  · 多套配置与多语言同步 —— 支持建立「单位」「家」等多套独立内容配置并随时切换，共享分类模板与版式习惯；内置简体中文、繁體中文、English、日本語、한국어、Français、Deutsch、Español 8 种界面语言；所有配置与记录支持 JSON 导入导出备份，并随 Chrome 登录的 Google 账号自动分片同步。

  【离线优先与隐私透明】
  · 无开发者自有服务器、无广告、无第三方埋点与统计。
  · 默认完全离线可用：内置 5 套渐变壁纸、1,103 条摘句与系统字体栈；在线壁纸、在线金句与快捷翻译仅在您主动订阅或输入内容时直接由浏览器请求对应公开接口，不经过开发者服务器。
  · 本地上传的自定义图片/视频壁纸仅保存在本机浏览器的 IndexedDB 中，不上传、不同步。
  · 为实现未填称呼时的默认问候语，本扩展仅在本地内存中读取当前 Chrome 账号邮箱前缀，绝不上传或共享。

  隐私政策：https://cyamz.top/todaydesk/privacy.html
  ```

- **类别（Category）**：`效率工具`（`Productivity`）
- **语言（Language）**：`中文（简体）`

### 4.2 English Store Listing（如需面向海外用户添加英文语言版本）

- **Title (≤75 chars)**
  ```text
  Zhaoxi · Focus & Productivity New Tab Dashboard
  ```

- **Summary (≤132 chars, 129 chars)**
  ```text
  Turn your New Tab into a calm daily workspace: single-mainline workbench, quick links, translator, to-dos, calendar, Pomodoro & quotes.
  ```

- **Detailed Description (English)**
  ```text
  Zhaoxi transforms Chrome's New Tab page into a calm, structured daily workspace designed to protect your focus.

  KEY FEATURES
  • Commander Workbench — Focus on one active mainline at a time with customizable category templates, progress tracking, advancement logs, and one-click Resume Prompt export. Capture stray ideas into the Capture Inbox with a configurable cooldown timer (1–168h) to resist distractions. Track daily curfew countdowns, exercise streaks, and personal principles in the Commander Handbook.
  • Quick Links — Clean tile grid with drag-and-drop reordering, custom icons, and support for chrome:// built-in pages.
  • Quick Translate — Instant side-by-side translation across 8 core + 12 extra languages powered by 6 free public endpoints with automatic failover and zero API keys required.
  • Daily To-Dos & Calendar — Today-focused task list with overdue carry-over, archive history, lunar calendar & public holiday badges (2026–2027), per-day notes, and monthly/yearly CSV export.
  • Weekly Review & Pomodoro Timer — Timestamp-calibrated Pomodoro timer (15–60 min) with a 7-day focus trend chart and weekly completion summary with CSV export.
  • Daily Quotes — 1,103 curated offline quotes across 7 languages with hover translations and detailed literary backgrounds, plus 6 optional online quote sources.
  • Free-Form Layout & Personalization — Drag-and-drop 12-column masonry cards (narrow / wide / full-width), 5 offline gradient wallpapers, local image/video wallpaper support (stored locally in IndexedDB), 4 optional online wallpaper feeds, frosted glass controls, 8 artistic clock styles, 8 UI languages, and multi-profile workspaces ("Work" / "Home") synced via your Chrome account.

  PRIVACY FIRST
  Zhaoxi has no backend server, no ads, and no analytics. All settings sync strictly through your own Google Chrome Sync storage. Optional wallpaper/quote feeds and quick translation connect directly from your browser only when you choose to use them.
  Privacy Policy: https://cyamz.top/todaydesk/privacy.html
  ```

### 4.3 商店图片上传顺序

1. **商店图标**：`chrome-web-store/icon/store-icon-128x128.png`
2. **截图（按序上传全部 5 张，均为 `1280×800` 不透明 PNG）**：
   - `chrome-web-store/screenshots/01-dashboard-overview.png`
   - `chrome-web-store/screenshots/02-todo-focus-calendar.png`
   - `chrome-web-store/screenshots/03-commander-workbench.png`
   - `chrome-web-store/screenshots/04-layout-quotes-translate.png`
   - `chrome-web-store/screenshots/05-personalization-profiles.png`
3. **小型宣传图**：`chrome-web-store/promo/promo-small-440x280.png`（`440×280`）
4. **精选宣传图**：`chrome-web-store/promo/promo-marquee-1400x560.png`（`1400×560`）

---

## 五、第四步：填写隐私权规范（Privacy Practices 标签页 — 过审关键）

> Google 审核团队以英文阅读为主，以下每一项建议**直接粘贴英文版**（或中英对照），表达清晰且完全符合审阅标准。

### 5.1 单一用途说明（Single purpose description）
```text
Zhaoxi replaces the Chrome New Tab page with a customizable personal productivity workspace combining a single-mainline focus workbench, quick links, instant translation, daily to-dos, lunar/holiday calendar, weekly review, Pomodoro timer, daily quotes, and wallpapers.
```

### 5.2 逐项权限理由（Permission justifications）

- **`storage` justification**
  ```text
  Used to persist user settings, quick links, to-do items, calendar notes, focus logs, Commander Workbench items, templates, and multi-profile workspaces locally and sync them across the user's own signed-in Chrome browsers via chrome.storage.sync.
  ```

- **`favicon` justification**
  ```text
  Used exclusively to render cached website icons via Chrome's built-in /_favicon/ endpoint for user-configured Quick Links tiles on the New Tab page, improving icon accuracy and offline reliability.
  ```

- **`identity` justification**
  ```text
  Used together with identity.email to call chrome.identity.getProfileUserInfo solely on the local device so the New Tab greeting can display a default friendly name derived from the Chrome profile email prefix when the user has not entered a custom display name. No OAuth tokens or external authentication requests are performed.
  ```

- **`identity.email` justification**
  ```text
  Used strictly locally in browser memory via chrome.identity.getProfileUserInfo to extract only the prefix before "@" of the signed-in Chrome user's email address as a fallback greeting name and placeholder text in Settings when displayName is left blank. The email address is never transmitted to any server, never stored remotely, and never shared with any third party.
  ```

- **Host permissions / Optional host permissions justification**（如后台要求填写可选主机权限理由）
  ```text
  All host permissions (www.bing.com, wallhaven.cc, *.wallhaven.cc, open.iciba.com) are declared strictly as optional_host_permissions and are never requested at install time. They are requested on demand via chrome.permissions.request only if the user explicitly opts into Bing Daily Wallpaper, Wallhaven Wallpaper, or iCiba Daily Quote in Settings, solely to fetch public wallpaper or quote JSON feeds.
  ```

- **是否使用远程代码（Are you using remote code?）**
  - 选择：**否，我没有使用远程代码（No, I am not using remote code）**
  - （全部 JS、CSS、图标、1,103 条内置摘句与 CSS 渐变壁纸均随包内置，`pnpm pack:ext` 已自动扫描确认无 `eval`、`new Function` 或远程 `<script>`。）

### 5.3 数据使用声明（Data Usage）— ⚠️ 请务必核对勾选

1. **因为你选择保留 `identity` 与 `identity.email` 权限**，Chrome 商店将读取当前 Chrome 登录邮箱视为访问**个人身份信息（PII）**。请在 Data Usage 列表中：
   - **勾选**：`个人身份信息（Personally identifiable information）`（涵盖邮箱地址用于本地默认问候语）
   - 若系统询问是否收集「网站内容 / 用户输入文本」：快捷翻译仅在用户主动输入文本时由浏览器直连公开免费翻译接口，开发者自身不收集、不留存任何用户文本；其余所有选项（健康、财务、认证凭据、位置、浏览历史、用户活动等）均**不勾选**。
2. **勾选底部的三项有限使用合规声明（Certifications）**：
   - [x] 我不会向第三方出售或转让用户数据（已获批准的用途除外）
   - [x] 我不会将用户数据用于与该商品单一用途无关的目的
   - [x] 我不会使用或转让用户数据以评估信用度或用于放贷
3. **隐私政策网址（Privacy policy URL）**：
   填入第二步部署好的公网链接，例如：`https://cyamz.top/todaydesk/privacy.html`

> **审核兜底提示**：极少数情况下，人工审核员可能会认为「仅用于问候语默认值」不足以支撑 `identity.email` 的最小权限原则。如果审核反馈要求移除 `identity.email`，你只需从 `todaydesk-source-v0.2.0/extension/manifest.json` 删掉 `"identity"` 和 `"identity.email"` 两项（`src/lib/profile.ts` 已做好空安全降级，无需改任何业务代码），把版本号改成 `1.0.1` 后重跑 `pnpm pack:ext` 重新上传，并将隐私声明改为「不收集任何用户数据」即可快速过审。

---

## 六、第五步：分发与提交审核（Distribution 标签页）

- **定价（Pricing）**：免费（Free）
- **可见性（Visibility）**：
  - 想让所有人都能在 Chrome 商店搜到 → 选 **公开（Public）**
  - 只想自己和朋友通过链接安装 → 选 **不公开（Unlisted）**
- **地区（Geographic distribution）**：勾选 **所有地区（All regions）**（已内置 8 种语言界面）
- 检查左上角 **Package / Store Listing / Privacy practices / Distribution** 四个页签均无红色感叹号 → 点击右上角 **「提交审核（Submit for review）」**！

---

## 七、后续版本迭代命令

1. 修改 `todaydesk-source-v0.2.0/extension/manifest.json` 中的 `"version"`（必须严格大于线上版本，如 `1.0.1`）。
2. 在 `todaydesk-source-v0.2.0` 目录运行：
   ```bash
   pnpm typecheck && pnpm pack:ext
   ```
3. 将新产出的 `artifacts/todaydesk-cws-vX.Y.Z.zip` 上传到开发者后台 Package 页签并提交审核。
