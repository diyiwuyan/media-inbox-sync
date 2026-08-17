import type { HttpGet, MediaItem, MediaProvider } from "../types";

interface YouTubeOEmbed {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
}

export class YouTubeProvider implements MediaProvider {
  readonly platform = "youtube" as const;

  constructor(private readonly httpGet: HttpGet) {}

  supports(url: URL): boolean {
    return /(^|\.)(youtube\.com|youtu\.be)$/i.test(url.hostname);
  }

  async fetch(url: URL): Promise<MediaItem> {
    const sourceId = this.videoId(url);
    if (!sourceId) throw new Error("没有从链接中识别出 YouTube 视频 ID。");
    const canonicalUrl = `https://www.youtube.com/watch?v=${sourceId}`;
    const response = await this.httpGet<YouTubeOEmbed>(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`
    );
    if (!response.json?.title) {
      throw new Error(`YouTube 元数据读取失败：HTTP ${response.status}`);
    }
    return {
      platform: this.platform,
      sourceId,
      sourceUrl: canonicalUrl,
      title: response.json.title,
      creator: response.json.author_name,
      coverUrl: response.json.thumbnail_url,
      tags: ["youtube"]
    };
  }

  private videoId(url: URL): string | undefined {
    if (url.hostname.endsWith("youtu.be")) return url.pathname.split("/").filter(Boolean)[0];
    return url.searchParams.get("v") || url.pathname.match(/\/(?:shorts|embed)\/([^/?#]+)/)?.[1];
  }
}
