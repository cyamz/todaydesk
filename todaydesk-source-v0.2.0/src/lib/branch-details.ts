// 模板内容的纯逻辑：进度怎么算、一条主线哪些块还没动。
// 不做渲染；storage 的清洗与聚光灯卡片共用这里的规则。
import type { Branch, BranchEntry, BranchTemplate, TemplateField } from "./types";

/** 检查类字段按「勾掉几条 / 共几条」算；备注类只算「写没写」 */
export type FieldProgress = {
  fieldId: string;
  label: string;
  done: number;
  total: number;
  /** 0–100 的整数；一条都没有时是 0 */
  percent: number;
};

export type BranchProgress = {
  /** 这个分类一共几块内容 */
  total: number;
  /** 已经动过的块数 */
  touched: number;
  percent: number;
  list: FieldProgress[];
};

export function entriesOf(branch: Branch, fieldId: string): BranchEntry[] {
  return branch.details[fieldId] ?? [];
}

/** 一块内容填了几条（空行不算） */
export function filledEntries(branch: Branch, fieldId: string): BranchEntry[] {
  return entriesOf(branch, fieldId).filter((entry) => entry.text.trim().length > 0);
}

export function filledCount(branch: Branch, fieldId: string): number {
  return filledEntries(branch, fieldId).length;
}

/** 某块内容的提示语：用户填的优先，其次用模板里那句中文提示 */
export function hintOf(field: TemplateField): string | undefined {
  return field.placeholder.trim() ? field.placeholder : undefined;
}

/** 写进某一块：换掉或新增一条，其它块原样不动 */
export function withEntries(branch: Branch, fieldId: string, entries: BranchEntry[]): Record<string, BranchEntry[]> {
  const next = { ...branch.details };
  if (entries.length === 0) delete next[fieldId];
  else next[fieldId] = entries;
  return next;
}

/** 勾掉 / 撤回一条清单项 */
export function toggleEntry(branch: Branch, fieldId: string, entryId: string): Record<string, BranchEntry[]> {
  return withEntries(
    branch,
    fieldId,
    entriesOf(branch, fieldId).map((entry) => (entry.id === entryId ? { ...entry, done: !entry.done } : entry)),
  );
}

/** 改一条：原地替换文字、保留勾选状态和创建时间；写空了就当删掉 */
export function editEntry(branch: Branch, fieldId: string, entryId: string, text: string): Record<string, BranchEntry[]> {
  const trimmed = text.trim();
  const current = entriesOf(branch, fieldId);
  const rest = current.filter((entry) => entry.id !== entryId);
  const kept = current.find((entry) => entry.id === entryId);
  return withEntries(
    branch,
    fieldId,
    trimmed ? [...rest, { id: entryId, text: trimmed, done: kept?.done ?? true, createdAt: kept?.createdAt ?? Date.now() }] : rest,
  );
}

export function removeEntry(branch: Branch, fieldId: string, entryId: string): Record<string, BranchEntry[]> {
  return withEntries(branch, fieldId, entriesOf(branch, fieldId).filter((entry) => entry.id !== entryId));
}

/** 新开一条（笔记块一条就够，替换掉旧的） */
export function appendEntry(branch: Branch, field: TemplateField, text: string): Record<string, BranchEntry[]> {
  const entry = makeEntry(text, field.kind);
  const current = field.kind === "note" ? [] : entriesOf(branch, field.id);
  return withEntries(branch, field.id, [...current, entry]);
}

/**
 * 一条主线的进度：每块内容各占一格，所以「还有哪几块没动」一眼看得懂；
 * 检查类那块内部再按勾掉的比例算。刚写一句话就有像样的进度，
 * 勾掉清单里的一条也能立刻往前推。
 */
export function branchProgress(branch: Branch, template: BranchTemplate): BranchProgress {
  const list: FieldProgress[] = template.fields.map((field) => {
    const entries = filledEntries(branch, field.id);
    const total = field.kind === "checklist" ? entries.length : Math.min(1, entries.length);
    const done = field.kind === "checklist" ? entries.filter((entry) => entry.done).length : total;
    return {
      fieldId: field.id,
      label: field.label,
      done,
      total,
      percent: total === 0 ? 0 : Math.round((done / total) * 100),
    };
  });
  const points = list.reduce((sum, field) => sum + (field.total === 0 ? 0 : Math.min(1, field.done / field.total)), 0);
  return {
    total: list.length,
    touched: list.filter((field) => field.total > 0).length,
    percent: list.length === 0 ? 0 : Math.round((points / list.length) * 100),
    list,
  };
}

/** 还没动过的第一块：主线卡上直接告诉人「下一块写哪里」 */
export function nextEmptyField(branch: Branch, template: BranchTemplate) {
  return template.fields.find((field) => filledCount(branch, field.id) === 0) ?? null;
}

/** 一条新内容：检查类默认没勾，备注类填了就当成已完成 */
export function makeEntry(text: string, kind: "note" | "checklist", at: number = Date.now()): BranchEntry {
  return {
    id: `e${at.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
    text,
    done: kind === "note",
    createdAt: at,
  };
}
