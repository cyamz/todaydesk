// 指挥官工作台的纯逻辑：规则判定、边界校验与默认手册。
// 不读写存储，不做渲染；storage 的 normalize 与各组件共用这里的规则。
import { dateKey } from "./dates";
import type { Branch, BranchTemplate, Idea, IdeaNeed, KindTag, LibraryProject, Principle, PrincipleKind } from "./types";

/** 各文本字段上限：既防误粘贴长文，也让整份状态留在同步配额内 */
export const LIMITS = {
  title: 80,
  blocker: 160,
  nextAction: 160,
  prompt: 2000,
  idea: 200,
  principle: 200,
  record: 500,
} as const;

export const PRINCIPLE_KINDS: PrincipleKind[] = ["creed", "redline", "review"];

/** 默认分类标签：只是首次使用的起手式，之后在设置里可改名、增删 */
export const DEFAULT_TAGS: KindTag[] = [
  { id: "topic", label: "选题" },
  { id: "skill", label: "Skill" },
  { id: "tool", label: "工具" },
  { id: "learn", label: "学习" },
];

export const TAG_LABEL_MAX = 12;
export const TAGS_MAX = 12;

export function defaultTags(): KindTag[] {
  return DEFAULT_TAGS.map((tag) => ({ ...tag }));
}

/** 标签清洗：id 去重、名字截断；全被删掉时退回默认标签，保证至少有一类可用 */
export function normalizeTags(raw: unknown): KindTag[] {
  const list: KindTag[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const o = item as Partial<KindTag>;
      const id = typeof o.id === "string" ? o.id.trim().slice(0, 40) : "";
      const label = typeof o.label === "string" ? o.label.trim().slice(0, TAG_LABEL_MAX) : "";
      if (!id || !label || seen.has(id)) continue;
      seen.add(id);
      list.push({ id, label });
      if (list.length >= TAGS_MAX) break;
    }
  }
  return list.length > 0 ? list : defaultTags();
}

/** 把失效的 kind 归到现有标签上：老数据、被删掉的标签都落到第一类 */
export function resolveKind(tags: KindTag[], value: unknown): string {
  const id = typeof value === "string" ? value : "";
  return tags.some((tag) => tag.id === id) ? id : (tags[0]?.id ?? "topic");
}

export function tagLabel(tags: KindTag[], id: string): string {
  return tags.find((tag) => tag.id === id)?.label ?? tags[0]?.label ?? id;
}

/** 捕获箱两条副标签的默认文字 */
export const DEFAULT_NEED_LABELS: { blocker: string; itch: string } = {
  blocker: "卡死主线的刚需",
  itch: "手痒 · 想烧 Token",
};

export function normalizeNeedLabels(raw: unknown): { blocker: string; itch: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<"blocker" | "itch", unknown>>;
  const read = (value: unknown, fallback: string): string =>
    typeof value === "string" && value.trim() ? value.trim().slice(0, 24) : fallback;
  return { blocker: read(o.blocker, DEFAULT_NEED_LABELS.blocker), itch: read(o.itch, DEFAULT_NEED_LABELS.itch) };
}

export function isIdeaNeed(value: unknown): value is IdeaNeed {
  return value === "blocker" || value === "itch";
}

export function isPrincipleKind(value: unknown): value is PrincipleKind {
  return typeof value === "string" && (PRINCIPLE_KINDS as string[]).includes(value);
}

/** 手册不预置任何文字：里面的心法、红线、复盘都由使用者自己往里加 */
export const DEFAULT_PRINCIPLES: Principle[] = [];

export function defaultPrinciples(): Principle[] {
  return DEFAULT_PRINCIPLES.map((item) => ({ ...item }));
}

/** "HH:MM" → 当天第几分钟；非法格式返回 null */
export function parseClock(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** 清晨六点：封盘结束的分界，也是不动下一轮倒计时的起点 */
const NIGHT_END = 6 * 60;

export type CurfewState = {
  enabled: boolean;
  /** 已到宵禁时刻，并一直持续到第二天清晨 6 点 */
  active: boolean;
  /** 距离宵禁还有多少分钟（向上取整）；active 时为 0 */
  minutesLeft: number;
  /** 已经封盘多少分钟；active 时有效 */
  sinceMinutes: number;
};

/** 封盘窗口：从宵禁时刻一直持续到第二天清晨六点（凌晨设的就只到当天六点） */
function curfewSpan(target: number): number {
  const span = (NIGHT_END - target + 1440) % 1440;
  return span === 0 ? 1440 : span;
}

/** 宵禁到点后不再倒计时下一轮：封盘一直持续到早上六点，过了零点也不重置 */
export function curfewState(now: Date, curfew: string): CurfewState {
  const target = parseClock(curfew);
  if (target === null) return { enabled: false, active: false, minutesLeft: 0, sinceMinutes: 0 };
  const current = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  // 用「离宵禁时刻过去多久」判断是否在窗口内：跨零点天然连续，不会在 00:00 重置成新的倒计时
  const elapsed = (current - target + 1440) % 1440;
  const active = elapsed < curfewSpan(target);
  return {
    enabled: true,
    active,
    minutesLeft: active ? 0 : Math.max(1, Math.ceil(1440 - elapsed)),
    sinceMinutes: active ? Math.floor(elapsed) : 0,
  };
}

/** 连续运动天数：今天已打卡就从今天往前数，否则从昨天往前数 */
export function habitStreak(habitLog: Record<string, true>, todayKey: string): number {
  let cursor = new Date(`${todayKey}T12:00:00`);
  if (!habitLog[todayKey]) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (habitLog[dateKey(cursor)]) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }
  return streak;
}

/** 活跃主线是否已停滞（按 updatedAt 距今的整天数） */
export function staleDaysOf(updatedAt: number, now: number = Date.now()): number {
  return Math.floor(Math.max(0, now - updatedAt) / 86_400_000);
}

/** 灵感是否还在冷却期：刚需条目不受冷却限制 */
/** 项目库里多久没动（按 updatedAt 距今的整天数），和主线的僵尸提示同一口径 */
export function idleDaysOf(project: LibraryProject, now: number = Date.now()): number {
  return staleDaysOf(project.updatedAt, now);
}

/** 库里项目的推进记录条数（不打开详情也能看到「攒了多少」） */
export function projectRecordCount(project: LibraryProject): number {
  return project.records.length;
}

export function isCooling(idea: Idea, now: number = Date.now()): boolean {
  return idea.need !== "blocker" && now < idea.cooldownUntil;
}

export function coolingHoursLeft(idea: Idea, now: number = Date.now()): number {
  return Math.max(1, Math.ceil((idea.cooldownUntil - now) / 3_600_000));
}

/** 从心法里按种子挑一条；没有心法时返回 null */
export function pickCreed(principles: Principle[], seed: number): Principle | null {
  const creeds = principles.filter((p) => p.kind === "creed");
  if (creeds.length === 0) return null;
  return creeds[Math.abs(Math.floor(seed)) % creeds.length];
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(max, Math.max(min, n));
}

export { clampInt };

/**
 * 把续接 Prompt 整理成可直接粘贴的一段文字。
 * 带上模板与已填的内容块：换了分类、记了哪些材料，粘贴过去 AI 就知道全貌；
 * 没给模板时退回旧版那三段（卡点 / 下一步 / 背景）。
 */
export function buildResumePrompt(
  branch: Branch,
  template?: BranchTemplate,
  details: Branch["details"] = {},
): string {
  const blocks: string[] = [];
  if (template) {
    for (const field of template.fields) {
      const entries = (details[field.id] ?? []).filter((entry) => entry.text.trim());
      if (entries.length === 0) continue;
      const body =
        field.kind === "checklist"
          ? entries.map((entry) => `- [${entry.done ? "x" : " "}] ${entry.text}`).join("\n")
          : entries.map((entry) => entry.text).join("\n");
      blocks.push(`【${field.label}】\n${body}`);
    }
  } else {
    if (branch.blocker) blocks.push(`当前卡点：${branch.blocker}`);
    if (branch.nextAction) blocks.push(`下一步只做一件事：${branch.nextAction}`);
    if (branch.prompt) blocks.push(`背景与约束：\n${branch.prompt}`);
  }
  return [`我们继续做「${branch.title}」。`, ...blocks].join("\n\n");
}
