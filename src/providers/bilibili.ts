import type { HttpGet, MediaItem, MediaProvider, TranscriptCue } from "../types";
import { uniqueTags } from "../utils";

interface BilibiliVideoResponse {
  code: number;
  message?: string;
  data?: {
    bvid: string;
    title: string;
    desc?: string;
    pic?: string;
    pubdate?: number;
    duration?: number;
    tname?: string;
    owner?: { name?: string };
    pages?: Array<{ cid: number; part?: string; duration?: number }>;
  };
}

interface BilibiliPlayerResponse {
  code: number;
  data?: {
    subtitle?: {
      subtitles?: Array<{ subtitle_url?: string; lan_doc?: string }>;
    };
  };
}

interface BilibiliSubtitleResponse {
  body?: Array<{ from: number; to: number; content: string }>;
}

export class BilibiliProvider implements MediaProvider {
  readonly platform = "bilibili" as const;

  constructor(
    private readonly httpGet: HttpGet,
    private readonly sessData: string
  ) {}

  supports(url: URL): boolean {
    return /(^|\.)bilibili\.com$/i.test(url.hostname) || /(^|\.)b23\.tv$/i.test(url.hostname);
  }

  async fetch(url: URL): Promise<MediaItem> {
    let bvid = this.extractBvid(url);
    if (!bvid && /(^|\.)b23\.tv$/i.test(url.hostname)) {
      const resolved = await this.httpGet(url.href, this.headers());
      bvid = resolved.text.match(/BV[\w]+/i)?.[0];
    }
    if (!bvid) throw new Error("没有从链接中识别出 B 站 BV 号。请使用标准视频链接。");

    const response = await this.httpGet<BilibiliVideoResponse>(
      `https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`,
      this.headers()
    );
    const payload = response.json;
    if (!payload || payload.code !== 0 || !payload.data) {
      throw new Error(`B 站视频信息读取失败：${payload?.message || `HTTP ${response.status}`}`);
    }

    const data = payload.data;
    const cid = data.pages?.[0]?.cid;
    const transcript = cid ? await this.fetchTranscript(bvid, cid) : undefined;

    return {
      platform: this.platform,
      sourceId: data.bvid || bvid,
      sourceUrl: `https://www.bilibili.com/video/${data.bvid || bvid}`,
      title: data.title,
      creator: data.owner?.name,
      collection: data.tname,
      description: data.desc,
      coverUrl: data.pic?.replace(/^http:/, "https:"),
      publishedAt: data.pubdate ? new Date(data.pubdate * 1000).toISOString() : undefined,
      durationSeconds: data.duration,
      transcript,
      tags: uniqueTags(["bilibili", data.tname])
    };
  }

  private extractBvid(url: URL): string | undefined {
    return url.href.match(/BV[\w]+/i)?.[0];
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = {
      Referer: "https://www.bilibili.com/",
      "User-Agent": "Mozilla/5.0 MediaInboxObsidian/0.1"
    };
    if (this.sessData.trim()) {
      headers.Cookie = this.sessData.includes("=")
        ? this.sessData.trim()
        : `SESSDATA=${this.sessData.trim()}`;
    }
    return headers;
  }

  private async fetchTranscript(bvid: string, cid: number): Promise<TranscriptCue[] | undefined> {
    try {
      const player = await this.httpGet<BilibiliPlayerResponse>(
        `https://api.bilibili.com/x/player/v2?bvid=${encodeURIComponent(bvid)}&cid=${cid}`,
        this.headers()
      );
      const tracks = player.json?.data?.subtitle?.subtitles || [];
      const track = tracks.find((item) => item.subtitle_url) || tracks[0];
      if (!track?.subtitle_url) return undefined;

      const subtitleUrl = track.subtitle_url.startsWith("//")
        ? `https:${track.subtitle_url}`
        : track.subtitle_url;
      const subtitle = await this.httpGet<BilibiliSubtitleResponse>(subtitleUrl, this.headers());
      const cues = subtitle.json?.body;
      if (!cues?.length) return undefined;

      return cues.map((cue) => ({
        start: cue.from,
        end: cue.to,
        text: cue.content.trim(),
        href: `https://www.bilibili.com/video/${bvid}?t=${Math.floor(cue.from)}`
      }));
    } catch {
      // Subtitle availability varies by video and login state. Metadata import should still succeed.
      return undefined;
    }
  }
}
