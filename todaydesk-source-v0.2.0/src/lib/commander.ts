// 指挥官工作台的纯逻辑：规则判定、边界校验与默认手册。
// 不读写存储，不做渲染；storage 的 normalize 与各组件共用这里的规则。
import { dateKey } from "./dates";
import type { Branch, BranchKind, Idea, IdeaNeed, Principle, PrincipleKind } from "./types";

/** 各文本字段上限：既防误粘贴长文，也让整份状态留在同步配额内 */
export const LIMITS = {
  title: 80,
  blocker: 160,
  nextAction: 160,
  prompt: 2000,
  idea: 200,
  principle: 200,
} as const;

export const BRANCH_KINDS: BranchKind[] = ["topic", "skill", "tool", "learn"];
export const PRINCIPLE_KINDS: PrincipleKind[] = ["creed", "redline", "review"];

/** 分支类型的中文显示名，交给 t() 翻译 */
export const KIND_LABELS: Record<BranchKind, string> = {
  topic: "选题",
  skill: "Skill",
  tool: "工具",
  learn: "学习",
};

export function isBranchKind(value: unknown): value is BranchKind {
  return typeof value === "string" && (BRANCH_KINDS as string[]).includes(value);
}

export function isIdeaNeed(value: unknown): value is IdeaNeed {
  return value === "blocker" || value === "itch";
}

export function isPrincipleKind(value: unknown): value is PrincipleKind {
  return typeof value === "string" && (PRINCIPLE_KINDS as string[]).includes(value);
}

/** 首次使用的默认手册：心法与红线取自这次讨论定下的几条，之后可自由增删改 */
export const DEFAULT_PRINCIPLES: Principle[] = [
  { id: "p-creed-1", kind: "creed", text: "额度过期是赚了；别为了用满 Token 去造低价值工具。", createdAt: 0 },
  { id: "p-creed-2", kind: "creed", text: "同一时间只养 1 条主线：新坑想进，先交付或冻结旧的。", createdAt: 0 },
  { id: "p-creed-3", kind: "creed", text: "收藏 100 个技巧不等于学会；7 天内用不上的，不收藏。", createdAt: 0 },
  { id: "p-creed-4", kind: "creed", text: "先啃 30 分钟主线，再刷视频；顺序反了，一天就废了。", createdAt: 0 },
  { id: "p-redline-1", kind: "redline", text: "当前选题没定稿前，不开新的 Deep Research。", createdAt: 0 },
  { id: "p-redline-2", kind: "redline", text: "Bug 没卡死今天的主线，不当场修，只记进捕获箱。", createdAt: 0 },
  { id: "p-redline-3", kind: "redline", text: "分享用的工具、Skill 检查页，不顺手改；统一记下，等评审时再排。", createdAt: 0 },
];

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

export type CurfewState = {
  enabled: boolean;
  /** 已到宵禁时刻 */
  active: boolean;
  /** 距离宵禁还有多少分钟（向上取整）；active 时为 0 */
  minutesLeft: number;
};

/** 宵禁以本地时间为准，从设定时刻起持续到当天结束；过了零点算新的一天 */
export function curfewState(now: Date, curfew: string): CurfewState {
  const target = parseClock(curfew);
  if (target === null) return { enabled: false, active: false, minutesLeft: 0 };
  const current = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  if (current >= target) return { enabled: true, active: true, minutesLeft: 0 };
  return { enabled: true, active: false, minutesLeft: Math.max(1, Math.ceil(target - current)) };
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

/** 把续接 Prompt 整理成可直接粘贴的一段文字 */
export function buildResumePrompt(branch: Branch): string {
  const lines = [
    `我们继续做「${branch.title}」。`,
    branch.blocker ? `当前卡点：${branch.blocker}` : "",
    branch.nextAction ? `下一步只做一件事：${branch.nextAction}` : "",
    branch.prompt ? `背景与约束：\n${branch.prompt}` : "",
  ];
  return lines.filter(Boolean).join("\n");
}
