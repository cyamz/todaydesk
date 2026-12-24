// 主线模板：不同分类的主线长得不一样。
// 选题要论点、论据、例子、参考；学习要框架、概念、练习、盲区；Skill 要骨架、踩过的坑；
// 工具要解决的问题、方案、风险。这里只放「默认长什么样」的纯数据规则，不做渲染，
// 存储层的清洗（storage.normalizeTemplates）与聚光灯卡片共用这一份定义。
import type { Branch, BranchEntry, BranchKind, BranchTemplate, FieldKind, TemplateField } from "./types";

/** 每种字段最多几块、名字多长、内容多长：整份状态要留在同步配额里 */
export const FIELD_LABEL_MAX = 8;
export const FIELD_MAX = 10;
export const FIELD_VALUE_MAX = 2000;

/** 新建分类时默认给的那一块：一块自由文字，至少能用 */
export const DEFAULT_EXTRA_LABEL = "补充";

/** 哪些词算「勾选类」字段：这类字段按勾选算进度，其余按有没有内容算 */
const CHECK_WORDS = ["进度", "清单", "步骤", "检查", "确认", "计划", "框架", "练习", "任务"];

/** 按字段名猜类型：用户自己加的字段也能自动分对类 */
function guessKind(label: string): FieldKind {
  return CHECK_WORDS.some((word) => label.includes(word)) ? "checklist" : "note";
}

/** 每个标签的默认模板：按标签 id 精确匹配，改过名的标签仍保留它原来那一套 */
const KNOWN_OUTLINES: Record<string, TemplateField[]> = {
  topic: [
    { id: "point", label: "论点", kind: "note", placeholder: "这一篇到底要让读者相信什么？一句话说清" },
    { id: "evidence", label: "论据", kind: "checklist", placeholder: "能证明它的事实、数据、来源" },
    { id: "examples", label: "举例", kind: "note", placeholder: "一个具体的故事，比道理好使" },
    { id: "thinking", label: "思考", kind: "note", placeholder: "写到一半才发现的问题、想不通的地方" },
    { id: "outline", label: "大纲", kind: "checklist", placeholder: "开头、主体、结尾，一节一行" },
    { id: "references", label: "参考", kind: "note", placeholder: "读过的书、看过的文章、链接" },
    { id: "tasks", label: "待办", kind: "checklist", placeholder: "这一篇还要做哪些事" },
    { id: "closing", label: "收尾", kind: "note", placeholder: "标题、配图、发布渠道、要同步给谁" },
  ],
  learn: [
    { id: "framework", label: "框架", kind: "note", placeholder: "先搭一个最简单的骨架：它由哪几块组成" },
    { id: "concepts", label: "概念", kind: "checklist", placeholder: "必须弄懂的关键概念，一条一个" },
    { id: "practice", label: "练习", kind: "checklist", placeholder: "动手做过才算学会，一条一个" },
    { id: "blind", label: "盲区", kind: "note", placeholder: "还没搞懂、想跳过的部分写在这里" },
    { id: "questions", label: "问题", kind: "note", placeholder: "暂时没答案的疑问，攒着一起问" },
    { id: "sources", label: "资料", kind: "note", placeholder: "课程、书、文档、视频" },
    { id: "tasks", label: "待办", kind: "checklist", placeholder: "下一步要做的几件事" },
  ],
  skill: [
    { id: "skeleton", label: "骨架", kind: "note", placeholder: "这个 Skill 大致怎么走：输入 → 处理 → 输出" },
    { id: "inputs", label: "输入", kind: "note", placeholder: "要准备什么数据、文件、上下文" },
    { id: "cases", label: "用例", kind: "checklist", placeholder: "它最常被用来做的那几件事" },
    { id: "pitfalls", label: "踩过的坑", kind: "note", placeholder: "下次别再犯的写法" },
    { id: "scripts", label: "脚本", kind: "note", placeholder: "能直接复用的命令、模板、片段" },
    { id: "tasks", label: "待办", kind: "checklist", placeholder: "这个 Skill 还要补哪些东西" },
  ],
  tool: [
    { id: "problem", label: "要解决的问题", kind: "note", placeholder: "它替谁省下哪一步" },
    { id: "plan", label: "方案", kind: "note", placeholder: "大概怎么做，先跑通最小的一条" },
    { id: "deps", label: "依赖", kind: "note", placeholder: "要装的库、要开的权限、要借的 API" },
    { id: "tasks", label: "待办", kind: "checklist", placeholder: "拆成一条条能勾掉的活" },
    { id: "risks", label: "风险", kind: "note", placeholder: "会砸在哪里：限额、隐私、维护成本" },
    { id: "references", label: "参考", kind: "note", placeholder: "别人的实现、文档、灵感来源" },
  ],
};

/** 新分类 / 认不出的标签：一套最通用的骨架，仍然比一大段提示词好懂 */
const GENERIC_OUTLINE: TemplateField[] = [
  { id: "goal", label: "目标", kind: "note", placeholder: "这件事做成之后，是什么样子" },
  { id: "thinking", label: "思路", kind: "note", placeholder: "打算怎么走，先走哪条路" },
  { id: "links", label: "参考", kind: "note", placeholder: "相关的链接、文件、笔记" },
  { id: "tasks", label: "待办", kind: "checklist", placeholder: "下一步要做的事，一条一个" },
];

/** 深拷贝一份结构：模板是「用户数据」，任何写入都必须换成新对象 */
export function cloneFields(fields: TemplateField[]): TemplateField[] {
  return fields.map((field) => ({ ...field }));
}

/**
 * 某一类内容块的本地化名字：默认那套模板里的块名是中文，界面上先查词条；
 * 用户自己改过名 / 自己加的块查不到词条，原样显示。
 */
export function fieldLabel(t: (text: string) => string, field: TemplateField): string {
  return t(field.label);
}

/** 提示语同样过一遍词条：默认那几句中文在英文界面里也要跟着变 */
export function hintText(t: (text: string) => string, field: TemplateField): string {
  return t(field.placeholder);
}

/** 默认模板里那些中文块名与提示语，各语言词条表用（见 locales 里的「模板块名」段） */
export function defaultFieldTexts(): { label: string; placeholder: string }[] {
  return Object.values(KNOWN_OUTLINES)
    .flat()
    .concat(GENERIC_OUTLINE)
    .map((field) => ({ label: field.label, placeholder: field.placeholder }))
    .filter((item, index, all) => all.findIndex((other) => other.label === item.label) === index);
}

/** 新建分类时用的展开式：设置里加一类，模板也跟着长出来 */
export function defaultFieldsFor(tag: Pick<BranchTemplate, "id" | "label">): TemplateField[] {
  return cloneFields(KNOWN_OUTLINES[tag.id] ?? GENERIC_OUTLINE);
}

/** 首次使用（还没有存过模板）时，按设置里的分类生成一整套默认模板 */
export function defaultTemplates(tags: { id: string; label: string }[]): BranchTemplate[] {
  return tags.map((tag) => ({ id: tag.id, label: tag.label, fields: defaultFieldsFor(tag) }));
}

/**
 * 清洗存下来的模板：
 * - 只留下还有分类在用的那几套，且顺序跟着分类走；
 * - 分类改名了但模板没改，名字跟着分类走（不要出现两个名字）；
 * - 字段：id / 名字去重，类型不认识就按名字猜，块数截到 FIELD_MAX；
 * - 用户把某一套的块全删了（空数组）就尊重空数组，不偷偷塞回去。
 */
export function normalizeTemplates(raw: unknown, tags: { id: string; label: string }[]): BranchTemplate[] {
  return tags.map((tag) => {
    const item = Array.isArray(raw)
      ? (raw.find((t) => t && typeof t === "object" && (t as Partial<BranchTemplate>).id === tag.id) as
          | Partial<BranchTemplate>
          | undefined)
      : undefined;
    const label = typeof item?.label === "string" && item.label.trim() ? item.label.trim().slice(0, FIELD_LABEL_MAX + 4) : tag.label;
    if (!item || !Array.isArray(item.fields)) {
      return { id: tag.id, label, fields: defaultFieldsFor(tag) };
    }
    const fields: TemplateField[] = [];
    const seen = new Set<string>();
    for (const field of item.fields) {
      if (!field || typeof field !== "object") continue;
      const f = field as Partial<TemplateField>;
      const name = typeof f.label === "string" ? f.label.trim().slice(0, FIELD_LABEL_MAX) : "";
      if (!name) continue;
      let id = typeof f.id === "string" && f.id.trim() ? f.id.trim().slice(0, 40) : `f${fields.length}`;
      while (seen.has(id)) id = `${id}-${fields.length}`;
      seen.add(id);
      const kind: FieldKind = f.kind === "checklist" || f.kind === "note" ? f.kind : guessKind(name);
      const placeholder = typeof f.placeholder === "string" ? f.placeholder.slice(0, FIELD_VALUE_MAX) : "";
      fields.push({ id, label: name, kind, placeholder });
      if (fields.length >= FIELD_MAX) break;
    }
    return { id: tag.id, label, fields };
  });
}

/** 拿某个分类的模板；分类刚建、模板还没跟上返通用的那一套 */
export function templateOf(templates: BranchTemplate[], kind: BranchKind): BranchTemplate {
  return templates.find((t) => t.id === kind) ?? { id: kind, label: kind, fields: cloneFields(GENERIC_OUTLINE) };
}

/** 新建/改名分类后调一次：已有那几套原样留着，缺的按默认长出来，多余的丢掉 */
export function syncTemplates(templates: BranchTemplate[], tags: { id: string; label: string }[]): BranchTemplate[] {
  const patched = templates
    .filter((t) => tags.some((tag) => tag.id === t.id))
    .map((t) => ({ ...t, label: tags.find((tag) => tag.id === t.id)?.label ?? t.label, fields: cloneFields(t.fields) }));
  return normalizeTemplates(patched, tags);
}

/**
 * 旧版主线（没有 details）迁移：把当年那几段通用文字按语义放进新模板。
 * 卡点 → 「卡点」块（没有就放第一块），下一步 → 「下一步」块，提示词 → 第一块备注。
 */
export function legacyDetails(
  branch: Pick<Branch, "blocker" | "nextAction" | "prompt">,
  template: BranchTemplate,
  at: number = Date.now(),
): Record<string, BranchEntry[]> {
  const out: Record<string, BranchEntry[]> = {};
  const put = (text: string, label: string, kind: FieldKind) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const candidates = [
      ...template.fields.filter((f) => f.label === label),
      ...template.fields.filter((f) => f.kind === kind),
      ...template.fields,
    ];
    const field = candidates.find((f) => !out[f.id]) ?? candidates[0];
    if (!field) return;
    out[field.id] = [{ id: `e${at.toString(36)}${Object.keys(out).length}`, text: trimmed, done: field.kind === "note", createdAt: at }];
  };
  put(branch.blocker, "卡点", "note");
  put(branch.nextAction, "下一步", "note");
  put(branch.prompt, "笔记", "note");
  return out;
}

/** 改一块的名字时顺手改类型：叫「清单 / 进度」这类词的按清单算 */
export function renameField(field: TemplateField, label: string): TemplateField {
  const name = label.trim().slice(0, FIELD_LABEL_MAX);
  if (!name) return field;
  return { ...field, label: name, kind: guessKind(name) };
}

/** 用户手加一块：默认叫「补充」，重名就加序号 */
export function addTemplateField(template: BranchTemplate, label: string = DEFAULT_EXTRA_LABEL): TemplateField {
  const name = label.trim().slice(0, FIELD_LABEL_MAX) || DEFAULT_EXTRA_LABEL;
  let unique = name;
  let n = 2;
  while (template.fields.some((f) => f.label === unique)) unique = `${name}${n++}`.slice(0, FIELD_LABEL_MAX);
  return {
    id: `f${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
    label: unique,
    kind: guessKind(unique),
    placeholder: "",
  };
}
