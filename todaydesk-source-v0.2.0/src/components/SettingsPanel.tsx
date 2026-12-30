// 设置抽屉：自研遮罩 + 右侧面板，不依赖 shadcn Dialog（避免 portal 层级与额外交互栈）。
// open=false 时整棵子树卸载，遮罩不会残留拦截页面点击。
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FileUp,
  ImagePlus,
  LayoutGrid,
  Star,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import {
  baseSettingsOf,
  blankProfileData,
  createId,
  createProfile,
  deleteProfile,
  exportState,
  getSnapshot,
  importState,
  mergeSettings,
  patchSettings,
  renameProfile,
  resetState,
  setState,
  switchProfile,
  SYNC_ACTIVE,
  useAppState,
  useSyncIssue,
} from "@/lib/storage";
import type { BranchTemplate, KindTag, TemplateField, ThemePref } from "@/lib/types";
import { defaultCards } from "@/lib/cards";
import { addTemplateField, FIELD_LABEL_MAX, FIELD_MAX, renameField, syncTemplates, templateOf } from "@/lib/templates";
import { TAG_LABEL_MAX, TAGS_MAX } from "@/lib/commander";
import { WALLPAPERS } from "@/lib/wallpapers";
import { useGoogleAccountName } from "@/lib/profile";
import { TIMER_STYLES, timerStyleClass } from "@/lib/timer-styles";
import { LANGUAGES } from "@/lib/i18n";
import { PANEL_BLUR_OPTIONS, PANEL_TONE_OPTIONS } from "@/lib/panel-style";
import { useT } from "@/hooks/use-i18n";
import { toast } from "sonner";
import { REFRESH_INTERVAL_OPTIONS } from "@/lib/refresh-interval";
import { WALLPAPER_SOURCES, getWallpaperSource, type WallpaperSource } from "@/lib/wallpaper-sources";
import { loadWallpaperPhoto, setBuiltinWallpaper, subscribeWallpaperSource, useWallpaperLoadState } from "@/lib/wallpaper-subscription";
import { localizeBuiltinQuote } from "@/lib/quote-l10n";
import {
  BUILTIN_QUOTE_LANGS,
  builtinQuoteCount,
  getQuoteSource,
  QUOTE_SOURCES,
  quoteCredit,
  quoteLangLabel,
  type BuiltinQuoteLang,
  type QuoteSource,
} from "@/lib/quote-sources";
import {
  clearQuoteRequestState,
  loadQuote,
  setBuiltinQuote,
  subscribeQuoteSource,
  useQuoteLoadState,
} from "@/lib/quote-subscription";
import {
  CUSTOM_WALLPAPER_ACCEPT,
  activateCustomWallpaper,
  ensureCustomWallpaperLoaded,
  formatCustomWallpaperSize,
  removeCustomWallpaper,
  uploadCustomWallpaper,
  useCustomWallpaper,
} from "@/lib/custom-wallpaper";

type Props = {
  open: boolean;
  onClose: () => void;
  /** 从设置里跳进主区的布局调整模式 */
  onEditLayout: () => void;
};

const THEME_OPTIONS: { value: ThemePref; label: string }[] = [
  { value: "auto", label: "跟随系统" },
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
];

type SettingsTab = "general" | "language" | "wallpaper" | "quote" | "panels" | "data";

const SETTINGS_TABS: { id: SettingsTab; label: string }[] = [
  { id: "general", label: "通用" },
  { id: "language", label: "语言" },
  { id: "wallpaper", label: "壁纸" },
  { id: "quote", label: "金句" },
  { id: "panels", label: "面板" },
  { id: "data", label: "数据" },
];

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-border/50 px-6 py-5 last:border-b-0">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

function SwitchRow({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-xl px-1 py-2 text-left transition-colors hover:bg-muted/50"
    >
      <span className="flex flex-col gap-0.5">
        <span className="text-sm text-foreground">{label}</span>
        <span className="text-xs text-muted-foreground">{desc}</span>
      </span>
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? "bg-primary" : "bg-muted-foreground/30"}`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full bg-background shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}

/** 宵禁时间行：开关控制是否启用，启用后可用时间输入调整到点时刻 */
function CurfewRow() {
  const t = useT();
  const { settings } = useAppState();
  const enabled = settings.curfew !== "";
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl px-1 py-2">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm text-foreground">{t("宵禁")}</span>
        <span className="text-xs text-muted-foreground">{t("到点后聚光灯换成封盘存盘提示，其他面板照常可用")}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {enabled ? (
          <input
            type="time"
            value={settings.curfew}
            aria-label={t("宵禁时间")}
            onChange={(event) => {
              if (event.target.value) patchSettings({ curfew: event.target.value });
            }}
            className="td-input td-inset h-8 w-[92px] rounded-lg px-2 text-xs tabular-nums"
          />
        ) : null}
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label={t("启用宵禁")}
          onClick={() => patchSettings({ curfew: enabled ? "" : "23:00" })}
          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${enabled ? "bg-primary" : "bg-muted-foreground/30"}`}
        >
          <span
            className={`absolute top-0.5 size-4 rounded-full bg-background shadow transition-all ${enabled ? "left-[18px]" : "left-0.5"}`}
          />
        </button>
      </span>
    </div>
  );
}

/** 主线专注时长的可选档位；FocusTimer 会把预设档位与本值合并去重 */
const MAINLINE_MINUTE_OPTIONS = [15, 25, 30, 45, 60];

/** 档位选择行：主线专注时长 */
function MinuteChoiceRow({
  label,
  desc,
  value,
  options,
  onChange,
}: {
  label: string;
  desc: string;
  value: number;
  options: number[];
  onChange: (next: number) => void;
}) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-4 px-1 py-2">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm text-foreground">{label}</span>
        <span className="text-xs text-muted-foreground">{desc}</span>
      </span>
      <span role="group" aria-label={label} className="flex shrink-0 flex-wrap justify-end gap-1.5">
        {options.map((opt) => {
          const active = opt === value;
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt)}
              className={`td-btn h-7 min-w-[38px] px-2 text-xs tabular-nums ${
                active ? "bg-primary text-primary-foreground hover:bg-primary" : "td-inset text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("{n}分", { n: opt })}
            </button>
          );
        })}
      </span>
    </div>
  );
}

/** 数值设置行：失焦或回车提交，按上下限取整后写回设置 */
function NumberRow({
  label,
  desc,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  desc: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  function commit(): void {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed) || draft.trim() === "") {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
    setDraft(String(clamped));
    if (clamped !== value) onChange(clamped);
  }

  return (
    <div className="flex items-center justify-between gap-4 px-1 py-2">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm text-foreground">{label}</span>
        <span className="text-xs text-muted-foreground">{desc}</span>
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft}
        aria-label={label}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          // 落在范围内的整数随输入立即生效，不必等失焦；越界或空值留到提交时夹回
          const parsed = Number(next);
          if (next.trim() !== "" && Number.isInteger(parsed) && parsed >= min && parsed <= max && parsed !== value) {
            onChange(parsed);
          }
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        // td-input 自带 width: 100%，这里用内联宽度覆盖，避免输入框把整行撑开
        style={{ width: 76 }}
        className="td-input td-inset h-8 shrink-0 rounded-lg px-2 text-right text-xs tabular-nums"
      />
    </div>
  );
}

/** 分类标签行：直接改名；删掉的分类会把已有条目归到第一类，不让它们变成无标签 */
function TagRow({ tag, canDelete, onFields }: { tag: KindTag; canDelete: boolean; onFields: () => void }) {
  const t = useT();
  const { settings, branches, ideas } = useAppState();
  const [draft, setDraft] = useState(tag.label);
  useEffect(() => {
    setDraft(tag.label);
  }, [tag.label]);

  const used = branches.filter((b) => b.kind === tag.id).length + ideas.filter((i) => i.kind === tag.id).length;
  // 这一类的模板可能还没存过（刚加的分类），templateOf 会给出通用的那套
  const fields = templateOf(settings.templates, tag.id).fields;

  function commit(): void {
    const label = draft.trim().slice(0, TAG_LABEL_MAX);
    if (!label) {
      setDraft(tag.label);
      return;
    }
    setDraft(label);
    if (label === tag.label) return;
    const tags = settings.tags.map((item) => (item.id === tag.id ? { ...item, label } : item));
    // 模板名跟着分类走，不然两处会各叫各的
    patchSettings({ tags, templates: syncTemplates(settings.templates, tags) });
  }

  function remove(): void {
    const rest = settings.tags.filter((item) => item.id !== tag.id);
    const fallback = rest[0];
    if (!fallback) return;
    patchSettings({ tags: rest, templates: syncTemplates(settings.templates, rest) });
    // 已有条目当场改挂到第一类，界面上不会残留一个已经不存在的分类名
    setState((prev) => ({
      branches: prev.branches.map((b) => (b.kind === tag.id ? { ...b, kind: fallback.id } : b)),
      ideas: prev.ideas.map((i) => (i.kind === tag.id ? { ...i, kind: fallback.id } : i)),
    }));
    toast.success(t("已删除分类「{name}」", { name: tag.label }));
  }

  return (
    <div className="flex items-center gap-2 px-1 py-1.5">
      <input
        value={draft}
        maxLength={TAG_LABEL_MAX}
        aria-label={t("分类名")}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        className="td-input td-inset h-8 min-w-0 flex-1 rounded-lg px-2 text-xs"
      />
      <button
        type="button"
        onClick={onFields}
        aria-label={t("「{name}」记哪些内容", { name: tag.label })}
        className="td-btn td-inset h-8 shrink-0 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
      >
        <SlidersHorizontal className="size-3" />
        {t("{n} 块", { n: fields.length })}
      </button>
      <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground/70">{t("{n} 条", { n: used })}</span>
      <button
        type="button"
        onClick={remove}
        disabled={!canDelete}
        aria-label={t("删除分类「{name}」", { name: tag.label })}
        className="td-btn size-8 shrink-0 text-muted-foreground/70 hover:text-destructive disabled:pointer-events-none disabled:opacity-30"
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}

/** 一套模板写回设置：只替换这一类，其它分类的模板原样留着 */
function writeTemplate(template: BranchTemplate): void {
  const current = getSnapshot().settings.templates;
  const exists = current.some((t) => t.id === template.id);
  patchSettings({
    templates: exists ? current.map((t) => (t.id === template.id ? template : t)) : [...current, template],
  });
}

/** 一个分类的「记哪些内容」：改名、排序、加删、看它会变成什么样 */
function TemplateEditor({ template, onClose }: { template: BranchTemplate; onClose: () => void }) {
  const t = useT();
  const fieldCount = template.fields.length;

  function move(index: number, delta: number): void {
    const to = index + delta;
    if (to < 0 || to >= fieldCount) return;
    const fields = [...template.fields];
    const [item] = fields.splice(index, 1);
    if (!item) return;
    fields.splice(to, 0, item);
    writeTemplate({ ...template, fields });
  }

  function updateField(index: number, patch: Partial<TemplateField>): void {
    writeTemplate({
      ...template,
      fields: template.fields.map((field, i) => (i === index ? { ...field, ...patch } : field)),
    });
  }

  return (
    <div className="td-inset mt-2 rounded-xl px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-foreground">
          {t("「{name}」记哪些内容", { name: template.label })}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("收起")}
          className="td-btn size-6 text-muted-foreground/70 hover:text-foreground"
        >
          <X className="size-3" />
        </button>
      </div>
      <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground/80">
        {t("每条主线都会按这个顺序列出这些块，填了就能看到进度；名字里带「清单 / 进度 / 步骤 / 框架 / 练习 / 待办」的按勾选算。")}
      </p>
      <ol className="mt-2 flex flex-col gap-1">
        {template.fields.map((field, index) => (
          <li key={field.id} className="flex items-center gap-1.5">
            <input
              key={`${field.id}-${field.label}`}
              defaultValue={field.label}
              maxLength={FIELD_LABEL_MAX}
              aria-label={t("内容块名字")}
              onBlur={(event) => {
                const next = renameField(field, event.target.value);
                if (next.label !== field.label || next.kind !== field.kind) updateField(index, { label: next.label, kind: next.kind });
                else event.target.value = field.label;
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.blur();
                }
              }}
              className="td-input td-inset h-7 min-w-0 flex-1 rounded-lg px-2 text-xs"
            />
            <button
              type="button"
              onClick={() => updateField(index, { kind: field.kind === "note" ? "checklist" : "note" })}
              aria-label={t("切换「{name}」的类型", { name: field.label })}
              className={`td-btn h-7 shrink-0 rounded-lg px-1.5 text-[10px] ${
                field.kind === "checklist"
                  ? "bg-primary/15 text-foreground"
                  : "td-inset text-muted-foreground hover:text-foreground"
              }`}
            >
              {field.kind === "checklist" ? t("清单") : t("笔记")}
            </button>
            <button
              type="button"
              onClick={() => move(index, -1)}
              disabled={index === 0}
              aria-label={t("上移「{name}」", { name: field.label })}
              className="td-btn size-6 shrink-0 text-muted-foreground/70 hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
            >
              <ArrowUp className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => move(index, 1)}
              disabled={index === fieldCount - 1}
              aria-label={t("下移「{name}」", { name: field.label })}
              className="td-btn size-6 shrink-0 text-muted-foreground/70 hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
            >
              <ArrowDown className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => writeTemplate({ ...template, fields: template.fields.filter((_, i) => i !== index) })}
              aria-label={t("删掉「{name}」", { name: field.label })}
              className="td-btn size-6 shrink-0 text-muted-foreground/70 hover:text-destructive"
            >
              <Trash2 className="size-3" />
            </button>
          </li>
        ))}
      </ol>
      {fieldCount === 0 ? (
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground/80">
          {t("这一类已经没有内容块了：主线卡上只剩标题。点下面的「加一块」就能再加回来。")}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => writeTemplate({ ...template, fields: [...template.fields, addTemplateField(template)] })}
        disabled={fieldCount >= FIELD_MAX}
        className="td-btn td-inset mt-2 gap-1 px-2 py-1 text-[11px] disabled:pointer-events-none disabled:opacity-35"
      >
        <Plus className="size-3" />
        {t("加一块")}
      </button>
    </div>
  );
}

/** 文案行：改的是界面里的一句标签文字，失焦或回车提交 */
function TextRow({
  label,
  desc,
  value,
  maxLength,
  onChange,
}: {
  label: string;
  desc: string;
  value: string;
  maxLength: number;
  onChange: (next: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft(value);
  }, [value]);

  function commit(): void {
    const next = draft.trim().slice(0, maxLength);
    if (!next) {
      setDraft(value);
      return;
    }
    setDraft(next);
    if (next !== value) onChange(next);
  }

  return (
    <div className="flex items-center justify-between gap-4 px-1 py-2">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm text-foreground">{label}</span>
        <span className="text-xs text-muted-foreground">{desc}</span>
      </span>
      <input
        value={draft}
        maxLength={maxLength}
        aria-label={label}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        style={{ width: 168 }}
        className="td-input td-inset h-8 shrink-0 rounded-lg px-2 text-xs"
      />
    </div>
  );
}

function RefreshIntervalSelect({
  label,
  value,
  onChange,
  disabled = false,
  hint,
}: {
  label: string;
  value: number;
  onChange: (seconds: number) => void;
  disabled?: boolean;
  hint: string;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-1 border-t border-border/40 pt-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] text-muted-foreground">{t("刷新频率")}</span>
        <select
          aria-label={label}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
          className="rounded-lg border border-border/70 bg-background/50 px-2 py-1 text-[11px] text-foreground outline-none transition-colors focus:border-ring/60 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {REFRESH_INTERVAL_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.label)}
            </option>
          ))}
        </select>
      </div>
      <p className="text-[10px] leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  );
}

function WallpaperSourcePicker() {
  const { settings, wallpaperPhoto } = useAppState();
  const t = useT();
  const load = useWallpaperLoadState();
  const activeSource = settings.wallpaperSource === "builtin" || settings.wallpaperSource === "custom" ? null : settings.wallpaperSource;

  const choose = (source: WallpaperSource) => {
    if (settings.wallpaperSource === source.id) {
      void loadWallpaperPhoto(source.id, { fresh: true });
    } else {
      void subscribeWallpaperSource(source.id);
    }
  };

  return (
    <Section
      title={t("在线壁纸 · 订阅")}
      hint={t("公开 API 的每日 / 随机壁纸，全部无需 API Key；选择即订阅，只在需要时联网。")}
    >
      <div className="grid grid-cols-2 gap-2.5">
        {WALLPAPER_SOURCES.map((source) => {
          const active = settings.wallpaperSource === source.id;
          return (
            <button
              key={source.id}
              type="button"
              onClick={() => choose(source)}
              aria-pressed={active}
              title={t(source.blurb)}
              className={`relative flex h-[76px] flex-col justify-end overflow-hidden rounded-xl border p-2 text-left text-white transition-transform hover:scale-[1.02] ${
                active ? "border-transparent ring-2 ring-primary ring-offset-2 ring-offset-card" : "border-border/70"
              }`}
              style={{ background: source.swatch }}
            >
              <span className="absolute right-1.5 top-1.5 rounded-full bg-black/35 px-1.5 py-0.5 text-[10px]">
                {source.kind === "daily" ? t("每日") : t("随机")}
              </span>
              {active ? (
                <span className="absolute left-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-black/35">
                  <Check className="size-2.5 text-white" strokeWidth={3} />
                </span>
              ) : null}
              <span className="text-xs font-semibold">{t(source.name)}</span>
              <span className="truncate text-[10px] text-white/75">{t(source.license)}</span>
            </button>
          );
        })}
      </div>
      {load.error ? (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-[11px] leading-relaxed text-red-400">
          {t(load.error)}
        </p>
      ) : null}
      {load.loading && load.source !== activeSource ? (
        <p className="text-[11px] text-muted-foreground">
          {t("正在请求「{name}」的访问许可…", { name: t(getWallpaperSource(load.source ?? undefined)?.name ?? "在线壁纸") })}
        </p>
      ) : null}
      {activeSource ? (
        <div className="td-inset flex flex-col gap-2 rounded-xl px-3 py-2.5">
          {load.source === activeSource && load.loading ? (
            <span className="text-xs text-muted-foreground">{t("正在获取壁纸…")}</span>
          ) : null}
          {wallpaperPhoto?.source === activeSource ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground" title={wallpaperPhoto.title}>
                  {wallpaperPhoto.title}
                </span>
                <span className="shrink-0 text-[10px] text-muted-foreground">{wallpaperPhoto.day}</span>
              </div>
              <span className="text-[11px] leading-relaxed text-muted-foreground">{wallpaperPhoto.credit}</span>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={wallpaperPhoto.link}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  {t("查看来源")}
                </a>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void loadWallpaperPhoto(activeSource, { fresh: true })}
                    disabled={load.loading}
                    className="td-btn td-inset px-2.5 py-1 text-[11px] text-foreground disabled:opacity-50"
                  >
                    <RefreshCw className="size-3" />
                    {t("换一张")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuiltinWallpaper(settings.wallpaper)}
                    className="td-btn px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    {t("取消订阅")}
                  </button>
                </div>
              </div>
            </>
          ) : null}
          <RefreshIntervalSelect
            label={t("在线壁纸刷新频率")}
            value={settings.wallpaperRefreshSec}
            onChange={(seconds) => patchSettings({ wallpaperRefreshSec: seconds })}
            hint={t("默认每天一换；可选 10 秒到 6 小时，到期后自动换一张。")}
          />
        </div>
      ) : null}
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t("必应每日与 Wallhaven 首次使用时会请求 Chrome 授权访问对应站点（只用来拉取壁纸，可随时在扩展详情里收回）。点任一内置壁纸或自定义背景即可取消在线订阅。")}
      </p>
    </Section>
  );
}

function QuoteSourcePicker() {
  const { settings, quote } = useAppState();
  const t = useT();
  const load = useQuoteLoadState();
  const activeQuote = quote && quote.source === settings.quoteSource ? quote : null;
  const displayQuote = activeQuote ? localizeBuiltinQuote(activeQuote, settings.language) : null;
  const activeSource = getQuoteSource(settings.quoteSource);
  const busy = load.loading && load.source === settings.quoteSource;
  const awaitingPermission =
    load.loading &&
    load.source !== null &&
    load.source !== settings.quoteSource &&
    Boolean(getQuoteSource(load.source)?.origins?.length);

  const choose = (source: QuoteSource) => {
    if (settings.quoteSource === source.id) {
      if (!source.refreshable) return;
      if (source.origins?.length) {
        // 已订阅但许可被收回时，点卡片也能重新发起授权，而不是只报错
        void subscribeQuoteSource(source.id);
        return;
      }
      void loadQuote(source.id, { fresh: true, excludeText: activeQuote?.text });
      return;
    }
    void subscribeQuoteSource(source.id).then((ok) => {
      if (ok) patchSettings({ showQuote: true });
    });
  };

  const toggleBuiltinLang = (lang: BuiltinQuoteLang) => {
    const current = settings.builtinQuoteLangs;
    const checked = current.includes(lang);
    if (checked && current.length === 1) {
      toast.info(t("至少保留一种内置语言"));
      return;
    }
    const next = checked ? current.filter((item) => item !== lang) : [...current, lang];
    patchSettings({ builtinQuoteLangs: next });
    if (settings.quoteSource === "builtin") {
      void loadQuote("builtin", { fresh: true });
    }
  };

  return (
    <Section
      title={t("每日金句 · 订阅")}
      hint={t("页眉时钟旁的一句多语言短句或古诗词；内置摘句可按语言自由搭配且完全离线，其余只在需要时联网。")}
    >
      {settings.quoteSource === "builtin" ? (
        <div className="td-inset flex flex-col gap-2 rounded-xl px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-foreground">{t("内置摘句语言")}</span>
            <span className="text-[10px] text-muted-foreground">{t("可多选")}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {BUILTIN_QUOTE_LANGS.map((lang) => {
              const active = settings.builtinQuoteLangs.includes(lang.id);
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => toggleBuiltinLang(lang.id)}
                  aria-pressed={active}
                  className={`rounded-lg border px-2 py-1.5 text-xs transition-all ${
                    active
                      ? "border-primary bg-primary/15 font-medium text-foreground shadow-[inset_0_0_0_1px_var(--primary)]"
                      : "border-border/60 bg-muted/40 text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground"
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground/80">
            {t("内置摘句会从所选语言里轮换；取消订阅在线来源后自动回到内置摘句。")}
          </p>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2.5">
        {QUOTE_SOURCES.map((source) => {
          const active = settings.quoteSource === source.id;
          return (
            <button
              key={source.id}
              type="button"
              onClick={() => choose(source)}
              aria-pressed={active}
              title={t(source.blurb)}
              className={`relative flex h-[76px] flex-col justify-end overflow-hidden rounded-xl border p-2 text-left text-white transition-transform hover:scale-[1.02] ${
                active ? "border-transparent ring-2 ring-primary ring-offset-2 ring-offset-card" : "border-border/70"
              }`}
              style={{ background: source.swatch }}
            >
              <span className="absolute right-1.5 top-1.5 rounded-full bg-black/35 px-1.5 py-0.5 text-[10px]">
                {source.kind === "offline" ? t("离线") : source.kind === "daily" ? t("每日") : t("随机")}
              </span>
              {active ? (
                <span className="absolute left-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-black/35">
                  <Check className="size-2.5 text-white" strokeWidth={3} />
                </span>
              ) : null}
              <span className="text-xs font-semibold">{t(source.name)}</span>
              <span className="truncate text-[10px] text-white/75">
                {source.id === "builtin"
                  ? t("{count} 条 · 无需联网", { count: builtinQuoteCount(settings.builtinQuoteLangs) })
                  : `${quoteLangLabel(source.lang, t)} · ${t(source.license)}`}
              </span>
            </button>
          );
        })}
      </div>
      {load.error ? (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-[11px] leading-relaxed text-red-400">
          {t(load.error)}
        </p>
      ) : null}
      {awaitingPermission ? (
        <p className="text-[11px] text-muted-foreground">
          {t("正在请求「{name}」的访问许可…", { name: t(getQuoteSource(load.source ?? undefined)?.name ?? "在线金句") })}
        </p>
      ) : null}
      <div className="td-inset flex flex-col gap-2 rounded-xl px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 flex-1 text-xs font-medium text-foreground">{t(activeSource?.name ?? "内置摘句")}</span>
          <span className="shrink-0 text-[10px] text-muted-foreground">
            {activeSource?.kind === "offline" ? t("每日轮换") : t("订阅中")}
          </span>
        </div>
        {displayQuote ? (
          <>
            <p className="line-clamp-2 text-[11px] leading-relaxed text-foreground/90">“{displayQuote.text}”</p>
            {displayQuote.translation ? (
              <p className="line-clamp-1 text-[10px] text-muted-foreground">{displayQuote.translation}</p>
            ) : null}
            <span className="text-[10px] text-muted-foreground">{quoteCredit(displayQuote)}</span>
          </>
        ) : (
          <span className="text-[11px] text-muted-foreground">
            {busy ? t("正在获取今日的这一句…") : t("还没有取到金句，换一句试试。")}
          </span>
        )}
        <RefreshIntervalSelect
          label={t("每日金句刷新频率")}
          value={activeSource?.refreshable === false ? 0 : settings.quoteRefreshSec}
          onChange={(seconds) => patchSettings({ quoteRefreshSec: seconds })}
          disabled={activeSource?.refreshable === false}
          hint={
            activeSource?.refreshable === false
              ? t("今日诗词每天固定一首，不支持定时刷新；切换其他来源后会沿用这里的设置。")
              : t("默认每天一换；可选 10 秒到 6 小时，到点自动换一句。")
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {activeSource?.homepage ? (
            <a
              href={activeSource.homepage}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              {t("查看来源")}
            </a>
          ) : (
            <span className="text-[10px] text-muted-foreground">
              {t("共 {count} 条摘句", { count: builtinQuoteCount(settings.builtinQuoteLangs) })}
            </span>
          )}
          <div className="flex items-center gap-1.5">
            {activeSource?.refreshable ? (
              <button
                type="button"
                onClick={() => void loadQuote(settings.quoteSource, { fresh: true, excludeText: activeQuote?.text })}
                disabled={busy}
                className="td-btn td-inset px-2.5 py-1 text-[11px] text-foreground disabled:opacity-50"
              >
                <RefreshCw className={`size-3 ${busy ? "animate-spin motion-reduce:animate-none" : ""}`} />
                {t("换一句")}
              </button>
            ) : null}
            {settings.quoteSource !== "builtin" ? (
              <button
                type="button"
                onClick={setBuiltinQuote}
                className="td-btn px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                {t("取消订阅")}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t("词霸每日一句首次使用时会请求 Chrome 授权访问 open.iciba.com（只用来读取每日一句，可随时在扩展详情里收回）；今日诗词与一言诗词允许跨域，无需授权。点「内置摘句」即可取消在线订阅。")}
      </p>
    </Section>
  );
}

function CustomWallpaperPicker() {
  const { settings } = useAppState();
  const t = useT();
  const custom = useCustomWallpaper();
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = custom.status === "saving";
  const active = settings.wallpaperSource === "custom";
  const meta = custom.meta;

  useEffect(() => {
    void ensureCustomWallpaperLoaded();
  }, []);

  const pick = () => fileRef.current?.click();

  return (
    <Section
      title={t("自定义背景")}
      hint={t("上传一张图片或一段视频当背景；文件只保存在这台设备的浏览器里，不上传、不跟随账号同步。")}
    >
      <input
        ref={fileRef}
        type="file"
        accept={CUSTOM_WALLPAPER_ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void uploadCustomWallpaper(file);
        }}
      />
      {meta ? (
        <div className="td-inset flex flex-col gap-2.5 rounded-xl p-2.5">
          <div className="relative h-24 overflow-hidden rounded-lg bg-muted">
            {meta.kind === "image" ? (
              <img src={custom.url ?? undefined} alt="" className="h-full w-full object-cover" />
            ) : (
              <video
                src={custom.url ?? undefined}
                className="h-full w-full object-cover"
                muted
                loop
                autoPlay
                playsInline
              />
            )}
          </div>
          <div className="flex min-w-0 items-center justify-between gap-2">
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground" title={meta.name}>
              {meta.name}
            </span>
            <span className="shrink-0 text-[10px] text-muted-foreground">
              {t(meta.kind === "video" ? "视频" : "图片")} · {formatCustomWallpaperSize(meta.size)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {active ? (
              <span className="td-inset rounded-full px-2.5 py-1 text-[11px] text-foreground">{t("正在使用")}</span>
            ) : (
              <button
                type="button"
                onClick={activateCustomWallpaper}
                disabled={busy}
                className="td-btn td-inset px-2.5 py-1 text-[11px] text-foreground disabled:opacity-50"
              >
                {t("设为背景")}
              </button>
            )}
            <button
              type="button"
              onClick={pick}
              disabled={busy}
              className="td-btn td-inset px-2.5 py-1 text-[11px] text-foreground disabled:opacity-50"
            >
              {busy ? t("正在保存…") : t("换一个")}
            </button>
            <button
              type="button"
              onClick={() => void removeCustomWallpaper()}
              disabled={busy}
              className="td-btn gap-1 px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              <Trash2 className="size-3" />
              {t("移除")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={pick}
          disabled={busy || custom.status === "loading"}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 px-3 py-4 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground disabled:opacity-50"
        >
          <ImagePlus className="size-4" />
          {busy ? t("正在保存…") : custom.status === "loading" ? t("正在读取…") : t("选择图片或视频")}
        </button>
      )}
      {custom.error ? (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-[11px] leading-relaxed text-red-400">
          {t(custom.error)}
        </p>
      ) : null}
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t("支持 JPG / PNG / WebP / GIF / AVIF 图片和 MP4 / WebM 视频，最大 512 MB。背景视频会铺满并循环播放；系统要求减少动态效果时只显示静态渐变。")}
      </p>
    </Section>
  );
}

function ProfilesSection() {
  const t = useT();
  const { profiles, activeProfileId } = useAppState();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  // 新建这套时是空配置还是把当前这套复制一份
  const [copyCurrent, setCopyCurrent] = useState(false);
  // 正在等用户确认清空的配置
  const [clearId, setClearId] = useState<string | null>(null);

  function add(): void {
    const name = newName.trim().slice(0, 24);
    if (!name) {
      toast.error(t("先给新配置起个名字"));
      return;
    }
    if (createProfile(name, !copyCurrent)) {
      setNewName("");
      setCopyCurrent(false);
      toast.success(copyCurrent ? t("已按当前这套新建配置「{name}」", { name }) : t("已新建空白配置「{name}」", { name }));
    }
  }

  function choose(id: string, name: string): void {
    if (id === activeProfileId) return;
    if (switchProfile(id)) toast.success(t("已切换到配置「{name}」", { name }));
  }

  function beginRename(id: string, name: string): void {
    setEditingId(id);
    setEditName(name);
    setConfirmId(null);
  }

  function saveRename(id: string): void {
    const name = editName.trim().slice(0, 24);
    if (!name) {
      toast.error(t("配置名称不能为空"));
      return;
    }
    if (renameProfile(id, name)) {
      setEditingId(null);
      toast.success(t("已改名为「{name}」", { name }));
    }
  }

  function remove(id: string, name: string): void {
    if (deleteProfile(id)) {
      setConfirmId(null);
      toast.success(t("已删除配置「{name}」", { name }));
    } else {
      toast.error(t("至少保留一套配置"));
    }
  }

  /** 清空某一套的内容，名字、分类和共享设置留着：换个地方重开一套，不用再配一遍 */
  function clear(id: string, name: string): void {
    const state = getSnapshot();
    const fresh = blankProfileData(state.settings.language);
    fresh.settings = mergeSettings(fresh.settings, baseSettingsOf(state.settings));
    const wasActive = id === activeProfileId;
    const profiles = state.profiles.map((p) =>
      p.id === id ? { ...p, data: wasActive ? null : blankProfileData(fresh.settings.language), updatedAt: Date.now() } : p,
    );
    // 清的不是当前这套，就不用动顶层数据
    setState((prev) => (wasActive ? { ...fresh, profiles } : { profiles, settings: prev.settings }));
    setClearId(null);
    toast.success(t("已清空「{name}」里的内容", { name }));
  }

  return (
    <div className="flex flex-col gap-2 border-t border-border/50 pt-4">
      <h4 className="text-xs font-semibold text-foreground">{t("配置")}</h4>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t("配置是一整套互相独立的内容：快捷链接、待办、指挥官工作台和所有记录都在里面。切换配置只是换一套，不会互相覆盖。")}
      </p>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t("两台电脑可以各用一套（比如单位用「单位」、家里用「家」）；每台电脑记住自己上次用的是哪一套，两台机器的记录会一起随账号同步。")}
      </p>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t("分类、内容块模板、目标、版式这些设置，所有配置共用一份；界面语言、主题、壁纸这些只在当前这台电脑上生效。")}
      </p>
      <ul className="flex flex-col gap-1.5">
        {profiles.map((p) => {
          const active = p.id === activeProfileId;
          return (
            <li key={p.id} className="td-inset flex flex-col gap-1.5 rounded-xl px-3 py-2">
              {editingId === p.id ? (
                <div className="flex items-center gap-2">
                  <input
                    value={editName}
                    maxLength={24}
                    onChange={(event) => setEditName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.nativeEvent.isComposing) saveRename(p.id);
                    }}
                    aria-label={t("配置名称")}
                    className="td-input td-inset min-w-0 flex-1 rounded-lg px-2 py-1 text-xs"
                  />
                  <button type="button" onClick={() => saveRename(p.id)} className="td-btn px-2 py-1 text-[11px] text-foreground">
                    {t("保存")}
                  </button>
                  <button type="button" onClick={() => setEditingId(null)} className="td-btn px-2 py-1 text-[11px] text-muted-foreground">
                    {t("取消")}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">{p.name}</span>
                  {active ? (
                    <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] leading-none text-primary">{t("当前")}</span>
                  ) : null}
                  {/* 两组配置各盯一个地方时，两台电脑都可能显示「当前」，所以不能只看「当前」两个字 */}
                  {active ? (
                    <button type="button" onClick={() => choose(p.id, p.name)} className="td-btn shrink-0 px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">
                      {t("切换")}
                    </button>
                  ) : null}
                  <button type="button" onClick={() => beginRename(p.id, p.name)} className="td-btn shrink-0 px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">
                    {t("改名")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClearId(p.id);
                      setConfirmId(null);
                    }}
                    className="td-btn shrink-0 px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    {t("清空")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmId(p.id)}
                    aria-label={t("删除配置「{name}」", { name: p.name })}
                    className="td-btn size-7 shrink-0 text-muted-foreground/70 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              )}
              {clearId === p.id ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background/60 px-2 py-1.5">
                  <span className="text-[11px] text-foreground">
                    {t("清空「{name}」里的链接、待办、主线和记录？名称、分类与设置会留下。", { name: p.name })}
                  </span>
                  <span className="flex gap-1.5">
                    <button type="button" onClick={() => setClearId(null)} className="td-btn px-2 py-1 text-[11px] text-muted-foreground">
                      {t("取消")}
                    </button>
                    <button
                      type="button"
                      onClick={() => clear(p.id, p.name)}
                      className="rounded-full bg-destructive px-2 py-1 text-[11px] font-medium text-destructive-foreground hover:opacity-90"
                    >
                      {t("确认清空")}
                    </button>
                  </span>
                </div>
              ) : null}
              {confirmId === p.id ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background/60 px-2 py-1.5">
                  <span className="text-[11px] text-foreground">
                    {t("确认删除配置「{name}」？其中的数据会一起删除。", { name: p.name })}
                  </span>
                  <span className="flex gap-1.5">
                    <button type="button" onClick={() => setConfirmId(null)} className="td-btn px-2 py-1 text-[11px] text-muted-foreground">
                      {t("取消")}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(p.id, p.name)}
                      className="rounded-full bg-destructive px-2 py-1 text-[11px] font-medium text-destructive-foreground hover:opacity-90"
                    >
                      {t("确认删除")}
                    </button>
                  </span>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <input
          type="checkbox"
          checked={copyCurrent}
          onChange={(event) => setCopyCurrent(event.target.checked)}
          className="size-3.5 accent-primary"
        />
        {t("新建时把当前这套的内容也复制一份（链接、待办、主线、记录）")}
      </label>
      <div className="flex items-center gap-2">
        <input
          value={newName}
          maxLength={24}
          onChange={(event) => setNewName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) add();
          }}
          placeholder={t("比如 单位、家")}
          aria-label={t("新配置名称")}
          className="td-input td-inset min-w-0 flex-1 rounded-xl px-3 py-2 text-xs focus:border-ring/60"
        />
        <button
          type="button"
          onClick={add}
          className="td-btn td-inset shrink-0 gap-1 px-3 py-2 text-xs text-muted-foreground hover:text-foreground"
        >
          <Plus className="size-3.5" />
          {t("新建空白配置")}
        </button>
      </div>
    </div>
  );
}

export function SettingsPanel({ open, onClose, onEditLayout }: Props) {
  const { settings, activeProfileId, profiles } = useAppState();
  const t = useT();
  const accountName = useGoogleAccountName();
  const syncIssue = useSyncIssue();
  const activeProfileName = profiles.find((p) => p.id === activeProfileId)?.name ?? t("默认配置");
  const [tab, setTab] = useState<SettingsTab>("general");
  const [importError, setImportError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  // 正在编辑哪一类的内容模板（null=没展开）
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      // 输入法组字时按 Esc 是在取消候选，不关面板
      if (event.key !== "Escape" || event.isComposing) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // 打开时把键盘焦点移进面板，关闭后还回原来的位置（通常是右上角的设置按钮）
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);

  // 关闭后清理一次性状态，下次打开是干净表单
  useEffect(() => {
    if (open) return;
    setTab("general");
    setConfirmReset(false);
    setImportError("");
  }, [open]);

  if (!open) return null;

  function handleExport() {
    const blob = new Blob([exportState()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "todaydesk-data.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const result = importState(String(reader.result ?? ""));
      setImportError(result.ok ? "" : t("导入失败：{error}", { error: result.error ?? t("未知错误") }));
    };
    reader.onerror = () => setImportError(t("导入失败：无法读取文件"));
    reader.readAsText(file);
  }

  return (
    <div className="fixed inset-0 z-50">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("设置")}
        className="td-panel absolute inset-y-3 right-3 flex w-full max-w-md flex-col overflow-hidden rounded-3xl sm:inset-y-5 sm:right-5"
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border/60 bg-inherit px-6 py-4">
          <h2 className="text-base font-semibold tracking-tight">{t("设置")}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("关闭设置")}
            className="td-btn size-8 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </header>

        {/* 分类页签：内容在下方独立滚动，不再整列从上滑到底 */}
        <div role="tablist" aria-label={t("设置分类")} className="flex shrink-0 gap-1 border-b border-border/60 px-4 py-2">
          {SETTINGS_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`settings-tab-${item.id}`}
                aria-selected={active}
                aria-controls={`settings-panel-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`flex-1 rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  active
                    ? "bg-primary font-medium text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                }`}
              >
                {t(item.label)}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`settings-panel-${tab}`}
          aria-labelledby={`settings-tab-${tab}`}
          className="td-scroll min-h-0 flex-1 overflow-y-auto"
        >
        {tab === "general" ? (
          <>
        <Section title={t("称呼")} hint={accountName ? t("用于新标签页的问候语，留空时默认使用 Google 账号名") : t("用于新标签页的问候语")}>
          <div className="td-inset flex items-center rounded-xl px-3 py-2">
            <input
              className="td-input text-sm"
              value={settings.displayName}
              maxLength={12}
              placeholder={accountName || t("例如：思远")}
              onChange={(event) => patchSettings({ displayName: event.target.value })}
            />
          </div>
        </Section>

        <Section title={t("主题")} hint={t("选择「跟随系统」时随系统外观自动切换")}>
          <div className="td-inset flex gap-1 rounded-xl p-1">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => patchSettings({ theme: option.value })}
                className={`flex-1 rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  settings.theme === option.value
                    ? "bg-background font-medium text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t(option.label)}
              </button>
            ))}
          </div>
        </Section>

        <Section title={t("框体样式")} hint={t("各面板卡片的颜色与毛玻璃强度，独立于页面主题")}>
          <div className="flex flex-col gap-2.5">
            <span className="text-[11px] text-muted-foreground">{t("框体颜色")}</span>
            <div className="grid grid-cols-3 gap-2">
              {PANEL_TONE_OPTIONS.map((option) => {
                const active = settings.panelTone === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => patchSettings({ panelTone: option.value })}
                    aria-pressed={active}
                    className={`rounded-xl border px-3 py-2 text-xs transition-all ${
                      active
                        ? "border-primary bg-primary/15 font-medium text-foreground shadow-[inset_0_0_0_1px_var(--primary)]"
                        : "border-border/60 bg-muted/40 text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground"
                    }`}
                  >
                    {t(option.label)}
                  </button>
                );
              })}
            </div>
            <span className="mt-1 text-[11px] text-muted-foreground">{t("毛玻璃")}</span>
            <div className="grid grid-cols-4 gap-2">
              {PANEL_BLUR_OPTIONS.map((option) => {
                const active = settings.panelBlur === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => patchSettings({ panelBlur: option.value })}
                    aria-pressed={active}
                    className={`rounded-xl border px-2 py-2 text-xs transition-all ${
                      active
                        ? "border-primary bg-primary/15 font-medium text-foreground shadow-[inset_0_0_0_1px_var(--primary)]"
                        : "border-border/60 bg-muted/40 text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground"
                    }`}
                  >
                    {t(option.label)}
                  </button>
                );
              })}
            </div>
          </div>
        </Section>

        <Section title={t("时间样式")} hint={t("左上角时间数字的字体与艺术效果，点一下即可切换")}>
          <div className="grid grid-cols-2 gap-2.5">
            {TIMER_STYLES.map((item) => {
              const active = settings.timerStyle === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => patchSettings({ timerStyle: item.id })}
                  aria-pressed={active}
                  className={`relative flex h-[72px] w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border px-2 transition-all duration-150 ${
                    active
                      ? "border-white/90 bg-white/15 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.9),0_0_16px_-6px_rgb(255_255_255/0.7)]"
                      : "border-white/10 bg-black/45 hover:border-white/30 hover:bg-black/55"
                  }`}
                >
                  <span
                    className={`td-timer ${timerStyleClass(item.id)}`}
                    style={{ fontSize: "1.65rem" }}
                  >
                    22:45
                  </span>
                  <span
                    className={`text-[10px] ${active ? "font-medium text-white" : "text-white/60"}`}
                  >
                    {t(item.label)}
                  </span>
                  {active ? (
                    <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-white text-black">
                      <Check className="size-2.5" strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </Section>
          </>
        ) : null}

        {tab === "language" ? (
          <>
            <Section title={t("界面语言")} hint={t("默认简体中文，切换后立即生效")}>
              <div className="grid grid-cols-2 gap-2">
                {LANGUAGES.map((item) => {
                  const active = settings.language === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => patchSettings({ language: item.id })}
                      aria-pressed={active}
                      className={`relative flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition-all ${
                        active
                          ? "border-primary bg-primary/15 font-medium text-foreground shadow-[inset_0_0_0_1px_var(--primary)]"
                          : "border-border/60 bg-muted/40 text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground"
                      }`}
                    >
                      <span>{item.label}</span>
                      {active ? <Check className="size-3.5 shrink-0 text-primary" strokeWidth={3} /> : null}
                    </button>
                  );
                })}
              </div>
            </Section>
            <Section title={t("显示说明")} hint={t("切换后界面文字与导出 CSV 会使用所选语言；内置金句和诗词仍保留原文内容。")}>
              <div className="flex flex-col gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                <span>{t("界面文字")} · {t("日期与星期")} · {t("节日与节气")} · {t("CSV 导出")}</span>
                <span>{t("支持简体中文、繁體中文、English、日本語、한국어、Français、Deutsch、Español。")}</span>
              </div>
            </Section>
          </>
        ) : null}

        {tab === "wallpaper" ? (
          <>
        <Section title={t("壁纸")} hint={t("5 套内置渐变壁纸，完全离线；点一下回到内置壁纸")}>
          <div className="grid grid-cols-3 gap-2.5">
            {WALLPAPERS.map((preset) => {
              const active = settings.wallpaperSource === "builtin" && settings.wallpaper === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setBuiltinWallpaper(preset.id)}
                  aria-pressed={active}
                  title={t(preset.name)}
                  className={`relative aspect-square overflow-hidden rounded-xl border transition-transform hover:scale-[1.04] ${
                    active ? "border-transparent ring-2 ring-primary ring-offset-2 ring-offset-card" : "border-border/70"
                  }`}
                  style={{ background: preset.swatch }}
                >
                  {active ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <Check className="size-4 text-white" strokeWidth={3} />
                    </span>
                  ) : null}
                  <span className="absolute inset-x-0 bottom-0 bg-black/25 py-0.5 text-center text-[10px] text-white">
                    {t(preset.name)}
                  </span>
                </button>
              );
            })}
          </div>
        </Section>

        <CustomWallpaperPicker />

        <WallpaperSourcePicker />
          </>
        ) : null}

        {tab === "quote" ? <QuoteSourcePicker /> : null}

        {tab === "panels" ? (
        <>
        <Section title={t("面板显示")} hint={t("关掉不需要的主区，界面会更聚焦")}>
          <div className="flex flex-col divide-y divide-border/40">
            <SwitchRow
              label={t("指挥官工作台")}
              desc={t("状态带、聚光灯、捕获箱与手册入口")}
              checked={settings.showCommander}
              onChange={(next) => patchSettings({ showCommander: next })}
            />
            <SwitchRow
              label={t("每日一句")}
              desc={t("页眉时钟旁的一句中英文短句或古诗词")}
              checked={settings.showQuote}
              onChange={(next) => patchSettings({ showQuote: next })}
            />
            <SwitchRow
              label={t("快捷入口")}
              desc={t("可拖拽排序的磁贴网格")}
              checked={settings.showLinks}
              onChange={(next) => patchSettings({ showLinks: next })}
            />
            <SwitchRow
              label={t("快捷翻译")}
              desc={t("中英互译与多语言互转，自动切换多个免费接口")}
              checked={settings.showTranslate}
              onChange={(next) => patchSettings({ showTranslate: next })}
            />
            <SwitchRow
              label={t("今日待办")}
              desc={t("只列归属于今天的待办，其他日期在日历里编辑")}
              checked={settings.showTodos}
              onChange={(next) => patchSettings({ showTodos: next })}
            />
            <SwitchRow
              label={t("日历")}
              desc={t("农历、法定节假日与调休，可按任意日期编辑")}
              checked={settings.showCalendar}
              onChange={(next) => patchSettings({ showCalendar: next })}
            />
            <SwitchRow
              label={t("每周总结")}
              desc={t("按周回看完成率、专注段数与每日备注")}
              checked={settings.showWeekReview}
              onChange={(next) => patchSettings({ showWeekReview: next })}
            />
            <SwitchRow
              label={t("专注计时")}
              desc={t("番茄钟与当日专注段统计")}
              checked={settings.showTimer}
              onChange={(next) => patchSettings({ showTimer: next })}
            />
          </div>
        </Section>
        <Section
          title={t("卡片布局")}
          hint={t("主区卡片可以自由摆放：进入调整模式后拖动卡片左上角的抓手换位置，或用宽度按钮把卡片改成窄、宽、整行")}
        >
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onEditLayout} className="td-btn td-inset gap-1.5 px-3 py-1.5 text-xs">
              <LayoutGrid className="size-3.5" />
              {t("调整布局")}
            </button>
            <button
              type="button"
              onClick={() => {
                patchSettings({ cardsDefault: getSnapshot().settings.cards });
                toast.success(t("已设为默认版式"));
              }}
              className="td-btn td-inset gap-1.5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Star className="size-3.5" />
              {t("设为默认版式")}
            </button>
            <button
              type="button"
              onClick={() => {
                // 「默认」是用户自己定下的那套；没设过（老数据）才回到内置默认
                const saved = getSnapshot().settings.cardsDefault;
                patchSettings({ cards: saved.length > 0 ? saved : defaultCards() });
                toast.success(t("已恢复默认布局"));
              }}
              className="td-btn td-inset gap-1.5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3.5" />
              {t("恢复默认布局")}
            </button>
          </div>
        </Section>
        <Section
          title={t("分类标签")}
          hint={t("主线与捕获箱共用这套分类：改名字、加删都行；点右边的「N 块」决定这类主线记哪些内容")}
        >
          <div className="flex flex-col divide-y divide-border/40">
            {settings.tags.map((tag) => (
              <TagRow
                key={tag.id}
                tag={tag}
                canDelete={settings.tags.length > 1}
                onFields={() => setEditingTag((prev) => (prev === tag.id ? null : tag.id))}
              />
            ))}
          </div>
          {editingTag ? (
            <TemplateEditor template={templateOf(settings.templates, editingTag)} onClose={() => setEditingTag(null)} />
          ) : null}
          <button
            type="button"
            onClick={() => {
              // 新分类连同它那套默认内容块一起长出来，主线卡才不会一片空白
              const tag = { id: createId(), label: t("新分类") };
              const tags = [...settings.tags, tag];
              patchSettings({ tags, templates: syncTemplates(settings.templates, tags) });
              setEditingTag(tag.id);
            }}
            disabled={settings.tags.length >= TAGS_MAX}
            className="td-btn td-inset gap-1.5 self-start px-3 py-1.5 text-xs disabled:pointer-events-none disabled:opacity-35"
          >
            <Plus className="size-3.5" />
            {t("添加一类")}
          </button>
          <div className="flex flex-col divide-y divide-border/40">
            <TextRow
              label={t("刚需标签")}
              desc={t("捕获箱里「卡死主线的刚需」那条副标签的文字")}
              value={settings.needLabels.blocker}
              maxLength={24}
              onChange={(next) => patchSettings({ needLabels: { ...settings.needLabels, blocker: next } })}
            />
            <TextRow
              label={t("手痒标签")}
              desc={t("捕获箱里「手痒 · 想烧 Token」那条副标签的文字")}
              value={settings.needLabels.itch}
              maxLength={24}
              onChange={(next) => patchSettings({ needLabels: { ...settings.needLabels, itch: next } })}
            />
          </div>
        </Section>
        <Section title={t("每日运动")} hint={t("状态带里的运动按钮按这个目标显示；设成 0 就只记打没打卡")}>
          <div className="flex flex-col divide-y divide-border/40">
            <NumberRow
              label={t("运动目标（分钟）")}
              desc={t("每天打算动多久，0–600 分钟")}
              value={settings.exerciseMinutes}
              min={0}
              max={600}
              onChange={(next) => patchSettings({ exerciseMinutes: next })}
            />
          </div>
        </Section>
        <Section title={t("宵禁与冷却")} hint={t("同一时间只养一条主线：新坑想进，先交付或冻结旧的；想法先进捕获箱冷静一下")}>
          <div className="flex flex-col divide-y divide-border/40">
            <CurfewRow />
            <NumberRow
              label={t("封盘提示时长（分钟）")}
              desc={t("宵禁到点后先显示「刚封盘」多少分钟，之后只留一句明早见，不再倒计时下一轮，5–240 分钟")}
              value={settings.curfewSettleMinutes}
              min={5}
              max={240}
              onChange={(next) => patchSettings({ curfewSettleMinutes: next })}
            />
            <MinuteChoiceRow
              label={t("主线专注时长")}
              desc={t("聚光灯「开始」按钮与状态带使用的分钟数")}
              value={settings.focusStartMinutes}
              options={MAINLINE_MINUTE_OPTIONS}
              onChange={(next) => patchSettings({ focusStartMinutes: next })}
            />
            <NumberRow
              label={t("冷却时长（小时）")}
              desc={t("手痒与冷却中的念头多久后才能立项，1–168 小时")}
              value={settings.cooldownHours}
              min={1}
              max={168}
              onChange={(next) => patchSettings({ cooldownHours: next })}
            />
            <NumberRow
              label={t("停滞提醒（天）")}
              desc={t("活跃主线多少天没更新时提示继续或冻结，1–60 天")}
              value={settings.staleDays}
              min={1}
              max={60}
              onChange={(next) => patchSettings({ staleDays: next })}
            />
            <div className="px-1 py-2 text-xs leading-relaxed text-muted-foreground">
              {t("手痒与冷却中的条目自动折叠，刚需条目不受冷却限制。")}
            </div>
          </div>
        </Section>
        </>
        ) : null}

        {tab === "data" ? (
        <Section
          title={t("数据")}
          hint={
            SYNC_ACTIVE
              ? t("所有内容都会随 Google 账号同步到登录了同一个账号的设备。这台电脑上次用的是「{name}」。", { name: activeProfileName })
              : t("所有内容仅保存在本机浏览器，卸载扩展即随之清除。这台电脑上次用的是「{name}」。", { name: activeProfileName })
          }
        >
          <ProfilesSection />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleExport} className="td-btn td-inset gap-1.5 px-3 py-1.5 text-xs">
              <Download className="size-3.5" />
              {t("导出备份")}
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="td-btn td-inset gap-1.5 px-3 py-1.5 text-xs"
            >
              <FileUp className="size-3.5" />
              {t("导入备份")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="td-btn td-inset gap-1.5 px-3 py-1.5 text-xs text-destructive"
            >
              <RotateCcw className="size-3.5" />
              {t("恢复默认")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) handleImportFile(file);
                event.target.value = "";
              }}
            />
          </div>
          {importError ? <span className="text-xs text-red-400">{importError}</span> : null}
          {syncIssue === "quota" ? (
            <span className="text-xs text-amber-300">
              {t("整套配置已超过 Google 账号的同步容量（约 100 KB），目前只保存在本机；删掉一些旧记录后会自动接着同步")}
            </span>
          ) : null}
          {syncIssue === "retry" ? (
            <span className="text-xs text-muted-foreground">{t("账号同步暂时失败，正在自动重试")}</span>
          ) : null}
          {confirmReset ? (
            <div className="td-inset flex flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-2.5">
              <span className="text-xs text-foreground">{t("确认重置？此操作不可撤销")}</span>
              <span className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="td-btn px-3 py-1 text-xs text-muted-foreground"
                >
                  {t("取消")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetState();
                    clearQuoteRequestState();
                    void removeCustomWallpaper();
                    setState({ links: [], todos: [], focusLog: {} });
                    setConfirmReset(false);
                  }}
                  className="rounded-full bg-destructive px-3 py-1 text-xs font-medium text-destructive-foreground transition-opacity hover:opacity-90"
                >
                  {t("确认重置")}
                </button>
              </span>
            </div>
          ) : null}
        </Section>
        ) : null}
        </div>
      </aside>
    </div>
  );
}
