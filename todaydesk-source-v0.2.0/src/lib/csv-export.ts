// CSV 导出：本周总结与日历按月/按年共用同一套列格式。
// 每个待办占一行；当天没有待办但有备注时也保留一行，方便直接导入表格软件。
import { dateKey, weekdayLabel } from "./dates";
import { translate, type Language } from "./i18n";

export type CsvTodo = {
  text: string;
  done: boolean;
};

export type CsvDay = {
  date: Date;
  todos: CsvTodo[];
  note: string;
};

const HEADER = ["日期", "星期", "待办任务", "完成状态", "备注"];

function csvHeader(lang: Language): string {
  return HEADER.map((label) => escapeCell(translate(lang, label))).join(",");
}

function escapeCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/** 生成含表头的 CSV 文本 */
export function buildTodoCsv(days: CsvDay[], lang: Language = "zh-CN"): string {
  const lines = [csvHeader(lang)];
  const doneText = translate(lang, "已完成");
  const undoneText = translate(lang, "未完成");
  for (const day of days) {
    const date = dateKey(day.date);
    const weekday = weekdayLabel(day.date, lang);
    const note = day.note.trim();
    if (day.todos.length === 0) {
      lines.push([date, weekday, "", "", note].map(escapeCell).join(","));
      continue;
    }
    day.todos.forEach((todo, index) => {
      // 当天备注只写在第一条待办上，避免多行重复
      lines.push(
        [date, weekday, todo.text, todo.done ? doneText : undoneText, index === 0 ? note : ""]
          .map(escapeCell)
          .join(","),
      );
    });
  }
  return lines.join("\r\n");
}

/** 下载为 .csv 文件，带 UTF-8 BOM 以免 Excel 打开中文乱码 */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
