import { App } from "obsidian";
import { createProviders, providerForUrl } from "../providers";
import type { HttpGet, HttpPost, ImportOptions, ImportResult, MediaInboxSettings } from "../types";
import { generateAiSummary } from "./ai";
import { desiredNotePath, ensureFolder, findMediaNote, uniquePath } from "./library";
import { mergeMediaNote, renderMediaNote } from "./markdown";
import { transcribeRemoteAudio } from "./transcription";

export class MediaImporter {
  constructor(
    private readonly app: App,
    private readonly settings: MediaInboxSettings,
    private readonly httpGet: HttpGet,
    private readonly httpPost: HttpPost
  ) {}

  async importUrl(rawUrl: string, options: ImportOptions): Promise<ImportResult> {
    const progress = options.onProgress || (() => undefined);
    progress({ stage: "recognizing", message: "正在识别链接和内容平台…" });
    const url = this.parseUrl(rawUrl);
    const provider = providerForUrl(
      createProviders(
        this.httpGet,
        this.httpPost,
        this.settings.bilibiliSessData,
        this.settings.xiaoyuzhouAccessToken
      ),
      url
    );
    progress({ stage: "reading", message: `正在从 ${this.platformName(provider.platform)} 读取内容和可用字幕…` });
    const media = await provider.fetch(url);
    const manualTranscript = options.manualTranscript?.trim();
    const shouldTranscribe = options.autoTranscribe ?? this.settings.autoTranscribeByDefault;
    const shouldSummarize = options.generateAiSummary ?? this.settings.addAiSummaryByDefault;
    const warnings: string[] = [];
    let transcriptSource: ImportResult["transcriptSource"] = manualTranscript
      ? "manual"
      : media.transcript?.length ? "platform" : "none";
    if (!manualTranscript && !media.transcript?.length && shouldTranscribe) {
      if (!this.settings.deepgramApiKey.trim()) {
        warnings.push("已请求自动转写，但尚未配置 Deepgram API Key。原始内容仍已保存。 ");
      } else if (!media.audioUrl) {
        warnings.push("该来源没有提供可访问的音频地址，无法自动转写。原始内容仍已保存。 ");
      } else {
        progress({ stage: "transcribing", message: "平台没有逐字稿，正在通过 Deepgram 转写音频…" });
        try {
          media.transcript = await transcribeRemoteAudio(media, this.settings, this.httpPost);
          transcriptSource = media.transcript?.length ? "asr" : "none";
          if (!media.transcript?.length) warnings.push("云端转写完成，但没有返回可用文本。 ");
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          warnings.push(`云端转写失败，但原始内容已继续导入：${message}`);
        }
      }
    }
    let aiSummary: string | undefined;
    if (shouldSummarize) {
      progress({ stage: "enhancing", message: "正在生成 AI 知识卡…" });
      try {
        aiSummary = await generateAiSummary(media, this.settings, manualTranscript);
        if (!aiSummary) warnings.push("没有可供 AI 总结的正文或逐字稿，已跳过知识卡。 ");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        warnings.push(`AI 知识卡生成失败，但原始内容已继续导入：${message}`);
      }
    }
    progress({ stage: "writing", message: "正在写入本地 Markdown 笔记…" });
    const note = renderMediaNote(media, {
      importedAt: new Date().toISOString(),
      aiSummary,
      manualTranscript
    });

    const desiredPath = desiredNotePath(this.settings.outputFolder, media);
    await ensureFolder(this.app, desiredPath.slice(0, desiredPath.lastIndexOf("/")));
    const existing = findMediaNote(this.app, this.settings.outputFolder, media.sourceId);
    if (existing) {
      const existingContent = await this.app.vault.read(existing);
      const finalPath = await uniquePath(this.app, desiredPath, existing.path);
      if (existing.path !== finalPath) await this.app.fileManager.renameFile(existing, finalPath);
      await this.app.vault.modify(existing, mergeMediaNote(existingContent, note));
      progress({ stage: "complete", message: "笔记已更新。" });
      return {
        path: existing.path,
        created: false,
        media,
        aiSummaryGenerated: Boolean(aiSummary),
        transcriptSource,
        warnings
      };
    }

    const path = await uniquePath(this.app, desiredPath);
    await this.app.vault.create(path, note);
    progress({ stage: "complete", message: "笔记已创建。" });
    return {
      path,
      created: true,
      media,
      aiSummaryGenerated: Boolean(aiSummary),
      transcriptSource,
      warnings
    };
  }

  private parseUrl(rawUrl: string): URL {
    try {
      const url = new URL(rawUrl.trim());
      if (!/^https?:$/.test(url.protocol)) throw new Error("unsupported protocol");
      return url;
    } catch {
      throw new Error("请输入完整的 http(s) 链接。");
    }
  }

  private platformName(platform: string): string {
    return {
      xiaoyuzhou: "小宇宙",
      bilibili: "B站",
      youtube: "YouTube",
      web: "网页"
    }[platform] || "内容平台";
  }
}
