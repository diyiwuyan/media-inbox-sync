import { describe, expect, it } from "vitest";
import { BilibiliProvider } from "../src/providers/bilibili";
import { XiaoyuzhouProvider } from "../src/providers/xiaoyuzhou";
import type { HttpGet, HttpPost, HttpResponse } from "../src/types";

const live = process.env.LIVE === "1" ? describe : describe.skip;

const get: HttpGet = async <T>(url: string, headers?: Record<string, string>) => {
  const response = await fetch(url, { headers });
  const text = await response.text();
  let json: T | undefined;
  try { json = JSON.parse(text) as T; } catch { json = undefined; }
  return { status: response.status, text, json };
};

const post: HttpPost = async <T>(url: string, body: string, headers?: Record<string, string>) => {
  const response = await fetch(url, { method: "POST", headers, body });
  const text = await response.text();
  let json: T | undefined;
  try { json = JSON.parse(text) as T; } catch { json = undefined; }
  return { status: response.status, text, json } as HttpResponse<T>;
};

live("live platform smoke tests", () => {
  it("reads a public Xiaoyuzhou episode", async () => {
    const media = await new XiaoyuzhouProvider(get, post, "").fetch(
      new URL("https://www.xiaoyuzhoufm.com/episode/6a4cf3472e335a35a80f939f")
    );
    expect(media.title).toContain("600");
    expect(media.collection).toBe("狗日子");
    expect(media.creator).toBeTruthy();
    expect(media.audioUrl).toMatch(/^https:/);
    expect(media.durationSeconds).toBeGreaterThan(1000);
  }, 20_000);

  it("reads a public Bilibili video", async () => {
    const media = await new BilibiliProvider(get, "").fetch(
      new URL("https://www.bilibili.com/video/BV1U2kYBEER5")
    );
    expect(media.title).toContain("Obsidian");
    expect(media.creator).toBeTruthy();
  }, 20_000);
});
