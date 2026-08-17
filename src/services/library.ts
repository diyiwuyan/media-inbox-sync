import { App, normalizePath, TFile, TFolder } from "obsidian";
import type { MediaInboxSettings, MediaItem, MediaPlatform } from "../types";
import { safeFileName } from "../utils";

export interface LibraryOrganizationResult {
  moved: number;
  pathMap: Map<string, string>;
}

export function platformFolder(platform: MediaPlatform): string {
  return {
    xiaoyuzhou: "小宇宙",
    bilibili: "B站",
    youtube: "YouTube",
    web: "网页"
  }[platform];
}

export function categoryFolder(media: Pick<MediaItem, "platform" | "collection" | "creator" | "sourceUrl">): string {
  const candidate = media.collection?.trim() || media.creator?.trim();
  if (candidate) return safeFileName(candidate).slice(0, 80) || "未分类";
  if (media.platform === "web") {
    try {
      return safeFileName(new URL(media.sourceUrl).hostname.replace(/^www\./, "")).slice(0, 80) || "未分类";
    } catch {
      return "未分类";
    }
  }
  return "未分类";
}

export function desiredNotePath(outputFolder: string, media: MediaItem): string {
  const title = safeFileName(media.title).slice(0, 160) || "未命名内容";
  return normalizePath(`${outputFolder}/${platformFolder(media.platform)}/${categoryFolder(media)}/${title}.md`);
}

export async function organizeMediaLibrary(
  app: App,
  settings: MediaInboxSettings
): Promise<LibraryOrganizationResult> {
  const pathMap = new Map<string, string>();
  let moved = 0;
  const root = normalizePath(settings.outputFolder);
  const files = app.vault.getMarkdownFiles().filter((file) => file.path.startsWith(`${root}/`));
  for (const file of files) {
    const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter;
    if (frontmatter?.type !== "media" || !frontmatter.source_id || !frontmatter.platform || !frontmatter.title) continue;
    const media: MediaItem = {
      platform: frontmatter.platform as MediaPlatform,
      sourceId: String(frontmatter.source_id),
      sourceUrl: String(frontmatter.source_url || ""),
      title: String(frontmatter.title),
      creator: String(frontmatter.creator || ""),
      collection: String(frontmatter.collection || "")
    };
    if (!["xiaoyuzhou", "bilibili", "youtube", "web"].includes(media.platform)) continue;
    const desired = await uniquePath(app, desiredNotePath(root, media), file.path);
    if (desired === file.path) continue;
    await ensureFolder(app, desired.slice(0, desired.lastIndexOf("/")));
    const oldPath = file.path;
    await app.fileManager.renameFile(file, desired);
    pathMap.set(oldPath, desired);
    moved += 1;
  }
  return { moved, pathMap };
}

export async function ensureFolder(app: App, path: string): Promise<void> {
  const parts = normalizePath(path).split("/").filter(Boolean);
  let current = "";
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    const existing = app.vault.getAbstractFileByPath(current);
    if (!existing) await app.vault.createFolder(current);
    else if (!(existing instanceof TFolder)) throw new Error(`无法创建目录：${current} 已被同名文件占用。`);
  }
}

export async function uniquePath(app: App, desired: string, currentPath?: string): Promise<string> {
  const existing = app.vault.getAbstractFileByPath(desired);
  if (!existing || desired === currentPath) return desired;
  const stem = desired.replace(/\.md$/i, "");
  for (let index = 2; index < 1000; index += 1) {
    const candidate = `${stem} (${index}).md`;
    const match = app.vault.getAbstractFileByPath(candidate);
    if (!match || candidate === currentPath) return candidate;
  }
  throw new Error("同名笔记过多，无法生成唯一文件名。");
}

export function findMediaNote(app: App, outputFolder: string, sourceId: string): TFile | undefined {
  const root = `${normalizePath(outputFolder)}/`;
  return app.vault.getMarkdownFiles().find((file) => {
    if (!file.path.startsWith(root)) return false;
    const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter;
    if (String(frontmatter?.source_id || "") === sourceId) return true;
    return file.name.startsWith(`${safeFileName(sourceId)} - `);
  });
}
