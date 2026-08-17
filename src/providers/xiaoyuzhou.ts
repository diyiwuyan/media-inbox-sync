import type { HttpGet, HttpPost, MediaItem, MediaProvider, TranscriptCue } from "../types";
import { firstJsonLd, metaContent, parseIsoDuration, stripHtml, uniqueTags } from "../utils";

interface XiaoyuzhouEpisode {
  eid?: string;
  title?: string;
  description?: string;
  shownotes?: string;
  duration?: number;
  pubDate?: string;
  transcriptMediaId?: string;
  transcript?: { mediaId?: string };
  image?: { picUrl?: string };
  enclosure?: { url?: string };
  media?: { source?: { url?: string } };
  podcast?: {
    title?: string;
    author?: string;
  };
}

interface TranscriptUrlResponse {
  data?: {
    transcriptUrl?: string;
    data?: { transcriptUrl?: string };
  };
}

interface XiaoyuzhouTranscriptSegment {
  startMs?: number;
  endMs?: number;
  text?: string;
}

export class XiaoyuzhouProvider implements MediaProvider {
  readonly platform = "xiaoyuzhou" as const;

  constructor(
    private readonly httpGet: HttpGet,
    private readonly httpPost: HttpPost,
    private readonly accessToken: string
  ) {}

  supports(url: URL): boolean {
    return /(^|\.)xiaoyuzhoufm\.com$/i.test(url.hostname) && url.pathname.includes("/episode/");
  }

  async fetch(url: URL): Promise<MediaItem> {
    const sourceId = url.pathname.match(/\/episode\/([^/?#]+)/)?.[1];
    if (!sourceId) throw new Error("没有从链接中识别出小宇宙单集 ID。");

    const response = await this.httpGet(url.href, {
      "User-Agent": "Mozilla/5.0 MediaInboxObsidian/0.1"
    });
    if (response.status >= 400 || !response.text) {
      throw new Error(`小宇宙页面读取失败：HTTP ${response.status}`);
    }

    const html = response.text;
    const episode = this.extractNextEpisode(html);
    const jsonLd = firstJsonLd(html);
    const pageTitle = stripHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
    const parsedTitle = this.parseTitle(pageTitle || metaContent(html, "og:title") || `小宇宙单集 ${sourceId}`);
    const series = this.recordValue(jsonLd?.partOfSeries);
    const associatedMedia = this.recordValue(jsonLd?.associatedMedia);
    const transcriptMediaId = episode?.transcriptMediaId || episode?.transcript?.mediaId;
    const transcript = transcriptMediaId
      ? await this.fetchOfficialTranscript(sourceId, transcriptMediaId)
      : undefined;

    return {
      platform: this.platform,
      sourceId,
      sourceUrl: `https://www.xiaoyuzhoufm.com/episode/${sourceId}`,
      title: episode?.title || metaContent(html, "og:title") || parsedTitle.title,
      creator: episode?.podcast?.author || this.extractAuthor(jsonLd),
      collection: episode?.podcast?.title || this.stringValue(series?.name) || parsedTitle.collection,
      description:
        (episode?.shownotes ? stripHtml(episode.shownotes) : undefined) ||
        episode?.description ||
        this.descriptionFromDocument(html, jsonLd),
      coverUrl:
        episode?.image?.picUrl ||
        metaContent(html, "og:image") ||
        this.stringValue(jsonLd?.image),
      audioUrl:
        episode?.media?.source?.url ||
        episode?.enclosure?.url ||
        metaContent(html, "og:audio") ||
        this.stringValue(associatedMedia?.contentUrl),
      publishedAt:
        episode?.pubDate ||
        this.stringValue(jsonLd?.datePublished) ||
        metaContent(html, "article:published_time"),
      durationSeconds: episode?.duration || parseIsoDuration(this.stringValue(jsonLd?.duration)),
      transcript,
      tags: uniqueTags(["xiaoyuzhou", "podcast", episode?.podcast?.title || parsedTitle.collection])
    };
  }

  private extractNextEpisode(html: string): XiaoyuzhouEpisode | undefined {
    const match = html.match(/<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
    if (!match?.[1]) return undefined;
    try {
      const parsed = JSON.parse(match[1]) as {
        props?: { pageProps?: { episode?: XiaoyuzhouEpisode } };
      };
      return parsed.props?.pageProps?.episode;
    } catch {
      return undefined;
    }
  }

  private async fetchOfficialTranscript(
    episodeId: string,
    mediaId: string
  ): Promise<TranscriptCue[] | undefined> {
    const token = this.accessToken.trim();
    if (!token) return undefined;
    try {
      const headers = this.appHeaders(token);
      const response = await this.httpPost<TranscriptUrlResponse>(
        "https://api.xiaoyuzhoufm.com/v1/episode-transcript/get",
        JSON.stringify({ eid: episodeId, mediaId }),
        headers
      );
      const transcriptUrl = response.json?.data?.transcriptUrl || response.json?.data?.data?.transcriptUrl;
      if (!transcriptUrl) return undefined;
      const transcriptResponse = await this.httpGet<XiaoyuzhouTranscriptSegment[]>(transcriptUrl, {
        "User-Agent": "Xiaoyuzhou/2.99.1(android 28)"
      });
      if (!Array.isArray(transcriptResponse.json)) return undefined;
      const cues = transcriptResponse.json
        .filter((segment) => segment.text?.trim())
        .map((segment) => ({
          start: Math.max(0, Number(segment.startMs || 0) / 1000),
          end: segment.endMs === undefined ? undefined : Math.max(0, Number(segment.endMs) / 1000),
          text: segment.text!.trim()
        }));
      return cues.length ? cues : undefined;
    } catch {
      // The token or upstream transcript API may expire. Keep metadata import usable.
      return undefined;
    }
  }

  private appHeaders(token: string): Record<string, string> {
    return {
      "x-jike-access-token": token,
      os: "android",
      "os-version": "28",
      manufacturer: "Xiaomi",
      model: "MI 6",
      resolution: "1080x1920",
      market: "xiaomi",
      applicationid: "app.podcast.cosmos",
      "app-version": "2.99.1",
      "app-buildno": "1362",
      timezone: "Asia/Shanghai",
      "Content-Type": "application/json;charset=utf-8",
      "User-Agent": "Xiaoyuzhou/2.99.1(android 28)"
    };
  }

  private parseTitle(value: string): { title: string; collection?: string } {
    const cleaned = value.replace(/\s*\|\s*小宇宙.*$/i, "").trim();
    const separator = cleaned.lastIndexOf(" - ");
    if (separator <= 0) return { title: cleaned };
    return {
      title: cleaned.slice(0, separator).trim(),
      collection: cleaned.slice(separator + 3).trim()
    };
  }

  private extractAuthor(jsonLd?: Record<string, unknown>): string | undefined {
    const author = jsonLd?.author;
    if (Array.isArray(author)) {
      return author
        .map((entry) => this.stringValue(this.recordValue(entry)?.name))
        .filter(Boolean)
        .join("、") || undefined;
    }
    return this.stringValue(this.recordValue(author)?.name) || this.stringValue(author);
  }

  private descriptionFromDocument(html: string, jsonLd?: Record<string, unknown>): string | undefined {
    const value = metaContent(html, "og:description") || this.stringValue(jsonLd?.description);
    return value ? stripHtml(value) : undefined;
  }

  private stringValue(value: unknown): string | undefined {
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
  }

  private recordValue(value: unknown): Record<string, unknown> | undefined {
    return value && typeof value === "object" && !Array.isArray(value)
      ? value as Record<string, unknown>
      : undefined;
  }
}
