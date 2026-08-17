import type { MediaItem, TranscriptCue } from "../types";
import { secondsToClock, uniqueTags, yamlString } from "../utils";

export interface RenderNoteOptions {
  importedAt: string;
  aiSummary?: string;
  manualTranscript?: string;
}

export const GENERATED_START = "<!-- media-inbox:generated:start -->";
export const GENERATED_END = "<!-- media-inbox:generated:end -->";
export const USER_START = "<!-- media-inbox:user:start -->";
export const USER_END = "<!-- media-inbox:user:end -->";

export function renderMediaNote(media: MediaItem, options: RenderNoteOptions): string {
  const tags = uniqueTags(["media-inbox", media.platform, ...(media.tags || [])]);
  const lines = [
    "---",
    "type: media",
    `platform: ${yamlString(media.platform)}`,
    `source_id: ${yamlString(media.sourceId)}`,
    `source_url: ${yamlString(media.sourceUrl)}`,
    `title: ${yamlString(media.title)}`,
    `creator: ${yamlString(media.creator || "")}`,
    `collection: ${yamlString(media.collection || "")}`,
    `published_at: ${yamlString(media.publishedAt || "")}`,
    `duration_seconds: ${Math.max(0, Math.round(media.durationSeconds || 0))}`,
    `status: inbox`,
    `progress: 0`,
    `favorite: false`,
    `imported_at: ${yamlString(options.importedAt)}`,
    "tags:",
    ...tags.map((tag) => `  - ${yamlString(tag)}`),
    "---",
    "",
    GENERATED_START,
    `# ${media.title}`,
    "",
    metadataCallout(media),
    ""
  ];

  if (media.coverUrl) {
    lines.push(`![封面](${media.coverUrl})`, "");
  }

  if (options.aiSummary) {
    lines.push("## AI 知识卡", "", options.aiSummary.trim(), "");
  }

  if (media.description) {
    lines.push("## 简介 / Shownotes", "", media.description.trim(), "");
  }

  const transcript = renderTranscript(media.transcript, options.manualTranscript);
  if (transcript) {
    lines.push("## 逐字稿", "", transcript, "");
  }

  if (media.audioUrl) {
    lines.push("## 音频", "", `[播放原始音频](${media.audioUrl})`, "");
  }

  lines.push(
    "## 来源",
    "",
    `[在 ${platformName(media.platform)} 打开](${media.sourceUrl})`,
    "",
    GENERATED_END,
    "",
    USER_START,
    "## 我的批注与心得",
    "",
    "> [!tip] 使用方法",
    "> 选中逐字稿中的句子，运行命令“为选中逐字稿添加批注”，这里会自动追加原文、时间点和心得。也可以直接在本节自由书写。",
    "",
    USER_END,
    ""
  );
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

export function mergeMediaNote(existing: string, next: string): string {
  const previousUser = extractBetween(existing, USER_START, USER_END)
    || extractLegacyUserSection(existing);
  if (!previousUser?.trim()) return next;
  const start = next.indexOf(USER_START);
  const end = next.indexOf(USER_END);
  if (start < 0 || end < start) return next;
  const contentStart = start + USER_START.length;
  return `${next.slice(0, contentStart)}\n${previousUser.trim()}\n${next.slice(end)}`;
}

export function appendAnnotation(note: string, annotation: string): string {
  const entry = annotation.trim();
  if (!entry) return note;
  const end = note.indexOf(USER_END);
  if (end >= 0) return `${note.slice(0, end).trimEnd()}\n\n${entry}\n\n${note.slice(end)}`;
  return `${note.trimEnd()}\n\n${USER_START}\n## 我的批注与心得\n\n${entry}\n\n${USER_END}\n`;
}

function metadataCallout(media: MediaItem): string {
  const parts = [
    `> [!info] 媒体信息`,
    `> - 平台：${platformName(media.platform)}`,
    `> - 作者：${media.creator || "未知"}`
  ];
  if (media.collection) parts.push(`> - 专辑 / 分区：${media.collection}`);
  if (media.durationSeconds) parts.push(`> - 时长：${secondsToClock(media.durationSeconds)}`);
  if (media.publishedAt) parts.push(`> - 发布：${media.publishedAt.slice(0, 10)}`);
  return parts.join("\n");
}

function renderTranscript(cues?: TranscriptCue[], manualTranscript?: string): string | undefined {
  if (manualTranscript?.trim()) return manualTranscript.trim();
  if (!cues?.length) return undefined;
  return cues
    .map((cue) => {
      const clock = secondsToClock(cue.start);
      const timestamp = cue.href ? `[${clock}](${cue.href})` : `**${clock}**`;
      const blockId = `^mi-cue-${Math.max(0, Math.round(cue.start * 1000))}`;
      return `${timestamp} ${cue.text} ${blockId}`;
    })
    .join("\n\n");
}

function extractBetween(value: string, startMarker: string, endMarker: string): string | undefined {
  const start = value.indexOf(startMarker);
  const end = value.indexOf(endMarker);
  if (start < 0 || end <= start) return undefined;
  return value.slice(start + startMarker.length, end).trim();
}

function extractLegacyUserSection(value: string): string | undefined {
  const match = value.match(/(^|\n)(## 我的批注与心得[\s\S]*)$/);
  return match?.[2]?.trim();
}

function platformName(platform: MediaItem["platform"]): string {
  return {
    xiaoyuzhou: "小宇宙",
    bilibili: "B站",
    youtube: "YouTube",
    web: "网页"
  }[platform];
}
