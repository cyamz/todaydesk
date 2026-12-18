/**
 * 在线壁纸源：公开 API 的每日 / 随机壁纸（全部免 API Key）。
 * 只在用户主动选择某个源后才会发请求；未订阅（wallpaperSource=builtin）时完全离线。
 * 每个源返回统一的 WallpaperPhoto，换源或到新的一天会自动重新获取。
 */
import { dateKey } from "./dates";

export type WallpaperSourceId = "bing" | "wallhaven" | "picsum" | "wikimedia";

export type WallpaperSource = {
  id: WallpaperSourceId;
  name: string;
  /** 设置面板里的一句说明 */
  blurb: string;
  kind: "daily" | "random";
  /** 版权提示：提醒用户这张图能不能随便用 */
  license: string;
  homepage: string;
  /** 跨域读取 JSON 所需的 optional_host_permissions（无此字段表示支持 CORS，无需授权） */
  origins?: string[];
  /** 设置面板里的色块 */
  swatch: string;
};

export type WallpaperPhoto = {
  source: WallpaperSourceId;
  /** 可直接作为 CSS 背景的图片地址 */
  url: string;
  title: string;
  credit: string;
  /** 原图 / 作者页，保留出处方便核对授权 */
  link: string;
  /** 抓取当天的本地日期（YYYY-MM-DD）：到新的一天自动换图 */
  day: string;
  fetchedAt: number;
};

export const WALLPAPER_SOURCES: WallpaperSource[] = [
  {
    id: "bing",
    name: "必应每日",
    blurb: "微软必应每天更新的精选风景图，附中文标题与版权说明。",
    kind: "daily",
    license: "微软 Bing 每日壁纸，仅限个人作壁纸使用",
    homepage: "https://www.bing.com/gallery",
    origins: ["https://www.bing.com/*"],
    swatch: "linear-gradient(135deg, #16324f, #4d8fc3 55%, #f0c08a)",
  },
  {
    id: "wallhaven",
    name: "Wallhaven",
    blurb: "壁纸社区：随机抽一张 1920×1080 以上、16:9 的 SFW 壁纸。",
    kind: "random",
    license: "社区投稿，版权归原作者；请到原图页查看",
    homepage: "https://wallhaven.cc/",
    origins: ["https://wallhaven.cc/*"],
    swatch: "linear-gradient(135deg, #1f2937, #5b21b6 55%, #7c3aed)",
  },
  {
    id: "picsum",
    name: "Lorem Picsum",
    blurb: "开源摄影图库：从 Unsplash 授权照片里随机抽一张，可按 1920×1080 裁取。",
    kind: "random",
    license: "Unsplash License · 免费可商用",
    homepage: "https://picsum.photos/",
    swatch: "linear-gradient(135deg, #0f172a, #0e7490 55%, #fbbf24)",
  },
  {
    id: "wikimedia",
    name: "维基每日图片",
    blurb: "维基共享资源每日精选图片，附作者与 CC 授权信息。",
    kind: "daily",
    license: "CC 授权（每张不同，见原图页）",
    homepage: "https://commons.wikimedia.org/",
    swatch: "linear-gradient(135deg, #1c1917, #7c2d12 55%, #f59e0b)",
  },
];

const SOURCE_IDS = new Set<string>(WALLPAPER_SOURCES.map((source) => source.id));

export function isWallpaperSourceId(value: unknown): value is WallpaperSourceId {
  return typeof value === "string" && SOURCE_IDS.has(value);
}

export function getWallpaperSource(id: string | undefined): WallpaperSource | undefined {
  return WALLPAPER_SOURCES.find((source) => source.id === id);
}

/** 校验持久化的照片记录（本地存储 / 导入备份都可能被改过，别把任意 URL 当背景） */
export function isWallpaperPhoto(value: unknown): value is WallpaperPhoto {
  if (!value || typeof value !== "object") return false;
  const photo = value as Partial<WallpaperPhoto>;
  return (
    isWallpaperSourceId(photo.source) &&
    typeof photo.url === "string" &&
    /^https:\/\//i.test(photo.url) &&
    typeof photo.title === "string" &&
    typeof photo.credit === "string" &&
    typeof photo.link === "string" &&
    /^https?:\/\//i.test(photo.link) &&
    typeof photo.day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(photo.day) &&
    typeof photo.fetchedAt === "number"
  );
}

export function isWallpaperPhotoFresh(
  photo: WallpaperPhoto | null | undefined,
  source: string,
  today: string = dateKey(),
  refreshSec = 0,
): photo is WallpaperPhoto {
  if (!photo || photo.source !== source) return false;
  if (refreshSec <= 0) return photo.day === today;
  const age = Date.now() - photo.fetchedAt;
  return age >= 0 && age < refreshSec * 1000;
}

type FetchOptions = { fresh?: boolean; excludeUrl?: string };

const REQUEST_TIMEOUT_MS = 15_000;

async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`请求失败（HTTP ${response.status}）`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

type BingImage = {
  url?: string;
  copyright?: string;
  copyrightlink?: string;
  title?: string;
};

function bingImageUrl(image: BingImage): string {
  const path = image.url ?? "";
  const absolute = path.startsWith("http") ? path : `https://www.bing.com${path}`;
  return absolute.replace(/^http:\/\//, "https://");
}

async function fetchBing(options: FetchOptions): Promise<WallpaperPhoto> {
  // n=8 取近 8 天的图。第一次订阅用当天（idx 0）；「换一张」从这 8 张里随机挑。
  const data = await getJson<{ images?: BingImage[] }>(
    "https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&mkt=zh-CN",
  );
  const images = (data.images ?? []).filter((image) => typeof image.url === "string" && image.url);
  if (!images.length) throw new Error("必应每日壁纸接口没有返回图片");
  const candidates = options.fresh
    ? images.filter((image) => bingImageUrl(image) !== options.excludeUrl)
    : images;
  const pool = candidates.length ? candidates : images;
  const picked = options.fresh ? pool[Math.floor(Math.random() * pool.length)] : pool[0];
  return {
    source: "bing",
    url: bingImageUrl(picked),
    title: picked.title?.trim() || "必应每日壁纸",
    credit: picked.copyright?.trim() || "Bing 每日壁纸",
    link: picked.copyrightlink || "https://www.bing.com/gallery",
    day: dateKey(),
    fetchedAt: Date.now(),
  };
}

type WallhavenItem = { id?: string; url?: string; path?: string; resolution?: string };

async function fetchWallhaven(options: FetchOptions): Promise<WallpaperPhoto> {
  const seed = Array.from({ length: 6 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");
  const params = new URLSearchParams({
    categories: "111",
    purity: "100",
    sorting: "random",
    order: "desc",
    atleast: "1920x1080",
    ratios: "16x9",
    page: "1",
    seed,
  });
  const data = await getJson<{ data?: WallhavenItem[] }>(`https://wallhaven.cc/api/v1/search?${params.toString()}`);
  const items = (data.data ?? []).filter((item) => item.path && /^https:\/\//.test(item.path));
  if (!items.length) throw new Error("Wallhaven 没有返回可用的壁纸");
  const candidates = options.fresh ? items.filter((item) => item.path !== options.excludeUrl) : items;
  const pool = candidates.length ? candidates : items;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  return {
    source: "wallhaven",
    url: picked.path!,
    title: `Wallhaven #${picked.id ?? "wallpaper"}`,
    credit: `Wallhaven 社区 · ${picked.resolution ?? "高清壁纸"}`,
    link: picked.url ?? "https://wallhaven.cc/",
    day: dateKey(),
    fetchedAt: Date.now(),
  };
}

type PicsumItem = { id?: string; author?: string; url?: string };

async function fetchPicsum(options: FetchOptions): Promise<WallpaperPhoto> {
  const page = 1 + Math.floor(Math.random() * 20);
  let list = await getJson<PicsumItem[]>(`https://picsum.photos/v2/list?page=${page}&limit=30`);
  if (!Array.isArray(list) || list.length === 0) {
    list = await getJson<PicsumItem[]>("https://picsum.photos/v2/list?page=1&limit=30");
  }
  const items = (list ?? []).filter((item) => typeof item.id === "string");
  if (!items.length) throw new Error("Lorem Picsum 没有返回可用的图片");
  const toUrl = (item: PicsumItem) => `https://picsum.photos/id/${item.id}/1920/1080`;
  const candidates = options.fresh ? items.filter((item) => toUrl(item) !== options.excludeUrl) : items;
  const pool = candidates.length ? candidates : items;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  return {
    source: "picsum",
    url: toUrl(picked),
    title: `Lorem Picsum #${picked.id}`,
    credit: `Photo by ${picked.author ?? "Unknown"} on Unsplash`,
    link: picked.url ?? "https://picsum.photos/",
    day: dateKey(),
    fetchedAt: Date.now(),
  };
}

type WikimediaImage = {
  title?: string;
  thumbnail?: { source?: string };
  image?: { source?: string };
  file_page?: string;
  artist?: { text?: string };
  license?: { type?: string };
};

async function fetchWikimedia(options: FetchOptions): Promise<WallpaperPhoto> {
  const offset = options.fresh ? 1 + Math.floor(Math.random() * 30) : 0;
  let lastError: unknown = null;
  for (let i = 0; i < 4; i += 1) {
    const day = new Date();
    day.setDate(day.getDate() - offset - i);
    const path = `${day.getFullYear()}/${day.getMonth() + 1}/${day.getDate()}`;
    for (const lang of ["zh", "en"]) {
      try {
        const feed = await getJson<{ image?: WikimediaImage }>(`https://api.wikimedia.org/feed/v1/wikipedia/${lang}/featured/${path}`);
        const image = feed.image;
        const url = image?.image?.source ?? image?.thumbnail?.source;
        if (!image || !url) continue;
        const title = (image.title ?? "维基每日图片").replace(/^File:/i, "").replace(/_/g, " ");
        return {
          source: "wikimedia",
          url,
          title,
          credit: `${image.artist?.text ?? "Wikimedia Commons"} · ${image.license?.type ?? "CC"}`,
          link: image.file_page ?? "https://commons.wikimedia.org/",
          day: dateKey(),
          fetchedAt: Date.now(),
        };
      } catch (error) {
        lastError = error;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("维基每日图片暂时没有可用的图片");
}

export async function fetchWallpaperPhoto(
  source: WallpaperSourceId,
  options: FetchOptions = {},
): Promise<WallpaperPhoto> {
  switch (source) {
    case "bing":
      return fetchBing(options);
    case "wallhaven":
      return fetchWallhaven(options);
    case "picsum":
      return fetchPicsum(options);
    case "wikimedia":
      return fetchWikimedia(options);
  }
}

export function wallpaperErrorMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === "AbortError") return "请求超时，请检查网络后重试";
  if (error instanceof Error) return error.message;
  return "未知错误";
}
