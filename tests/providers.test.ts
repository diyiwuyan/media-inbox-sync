import { describe, expect, it } from "vitest";
import { BilibiliProvider } from "../src/providers/bilibili";
import { XiaoyuzhouProvider } from "../src/providers/xiaoyuzhou";
import { YouTubeProvider } from "../src/providers/youtube";
import type { HttpGet, HttpPost, HttpResponse } from "../src/types";

function response<T>(json: T, text = ""): HttpResponse<T> {
  return { status: 200, text, json };
}

describe("platform providers", () => {
  it("parses Bilibili metadata and timestamped subtitles", async () => {
    const get: HttpGet = async <T>(url: string) => {
      if (url.includes("web-interface/view")) {
        return response({
          code: 0,
          data: {
            bvid: "BV1TEST",
            title: "测试视频",
            desc: "简介",
            duration: 90,
            tname: "知识",
            owner: { name: "测试 UP" },
            pages: [{ cid: 42 }]
          }
        }) as HttpResponse<T>;
      }
      if (url.includes("player/v2")) {
        return response({
          code: 0,
          data: { subtitle: { subtitles: [{ subtitle_url: "//example.com/subtitle.json" }] } }
        }) as HttpResponse<T>;
      }
      return response({ body: [{ from: 1.2, to: 3.4, content: "第一句" }] }) as HttpResponse<T>;
    };

    const media = await new BilibiliProvider(get, "").fetch(
      new URL("https://www.bilibili.com/video/BV1TEST")
    );
    expect(media.title).toBe("测试视频");
    expect(media.creator).toBe("测试 UP");
    expect(media.transcript?.[0]).toMatchObject({
      start: 1.2,
      text: "第一句",
      href: "https://www.bilibili.com/video/BV1TEST?t=1"
    });
  });

  it("resolves common Bilibili short links", async () => {
    const get: HttpGet = async <T>(url: string) => {
      if (url.includes("b23.tv")) {
        return response(undefined, '<a href="https://www.bilibili.com/video/BV1SHORT">video</a>') as HttpResponse<T>;
      }
      if (url.includes("web-interface/view")) {
        return response({
          code: 0,
          data: {
            bvid: "BV1SHORT",
            title: "短链视频",
            owner: { name: "UP" },
            pages: []
          }
        }) as HttpResponse<T>;
      }
      throw new Error(`unexpected request: ${url}`);
    };
    const media = await new BilibiliProvider(get, "").fetch(new URL("https://b23.tv/example"));
    expect(media.sourceId).toBe("BV1SHORT");
    expect(media.title).toBe("短链视频");
  });

  it("prefers Xiaoyuzhou __NEXT_DATA__ episode metadata", async () => {
    const episode = {
      eid: "xyz123",
      title: "一集播客",
      shownotes: "<p>第一段</p><p>第二段</p>",
      duration: 3600,
      pubDate: "2026-08-01T00:00:00.000Z",
      image: { picUrl: "https://example.com/cover.png" },
      enclosure: { url: "https://example.com/audio.m4a" },
      podcast: { title: "测试节目", author: "主播" }
    };
    const html = `<html><head><title>一集播客 - 测试节目 | 小宇宙 - 听播客，上小宇宙</title></head><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { episode } } })}</script></body></html>`;
    const get: HttpGet = async <T>() => response(undefined, html) as HttpResponse<T>;
    const post: HttpPost = async <T>() => response(undefined) as HttpResponse<T>;

    const media = await new XiaoyuzhouProvider(get, post, "").fetch(
      new URL("https://www.xiaoyuzhoufm.com/episode/xyz123")
    );
    expect(media).toMatchObject({
      title: "一集播客",
      collection: "测试节目",
      creator: "主播",
      description: "第一段\n\n第二段",
      durationSeconds: 3600,
      audioUrl: "https://example.com/audio.m4a"
    });
  });

  it("parses YouTube short URLs through oEmbed", async () => {
    const get: HttpGet = async <T>() => response({
      title: "YouTube 测试",
      author_name: "频道",
      thumbnail_url: "https://example.com/youtube.jpg"
    }) as HttpResponse<T>;
    const media = await new YouTubeProvider(get).fetch(new URL("https://youtu.be/abc123"));
    expect(media.sourceId).toBe("abc123");
    expect(media.creator).toBe("频道");
  });
});
