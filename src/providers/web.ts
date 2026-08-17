import type { HttpGet, MediaItem, MediaProvider } from "../types";
import { firstJsonLd, metaContent, stripHtml } from "../utils";

export class WebProvider implements MediaProvider {
  readonly platform = "web" as const;

  constructor(private readonly httpGet: HttpGet) {}

  supports(): boolean {
    return true;
  }

  async fetch(url: URL): Promise<MediaItem> {
    const response = await this.httpGet(url.href, {
      "User-Agent": "Mozilla/5.0 MediaInboxObsidian/0.1"
    });
    if (response.status >= 400 || !response.text) {
      throw new Error(`网页读取失败：HTTP ${response.status}`);
    }
    const html = response.text;
    const jsonLd = firstJsonLd(html);
    const title =
      metaContent(html, "og:title") ||
      (typeof jsonLd?.name === "string" ? jsonLd.name : undefined) ||
      stripHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || url.hostname);
    const description = metaContent(html, "og:description") || metaContent(html, "description");

    return {
      platform: this.platform,
      sourceId: this.stableId(url),
      sourceUrl: url.href,
      title,
      description: description ? stripHtml(description) : undefined,
      coverUrl: metaContent(html, "og:image"),
      publishedAt: metaContent(html, "article:published_time"),
      tags: ["web"]
    };
  }

  private stableId(url: URL): string {
    let hash = 2166136261;
    for (const char of url.href) {
      hash ^= char.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    }
    return Math.abs(hash >>> 0).toString(36);
  }
}
