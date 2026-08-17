import { describe, expect, it } from "vitest";
import { connectionStatus, detectPlatform, friendlyImportError } from "../src/ui-helpers";
import type { MediaInboxSettings } from "../src/types";

const settings: MediaInboxSettings = {
  outputFolder: "Media Inbox",
  addAiSummaryByDefault: false,
  aiEndpoint: "https://api.openai.com/v1",
  aiApiKey: "",
  aiModel: "gpt-test",
  aiPrompt: "test",
  bilibiliSessData: "",
  xiaoyuzhouAccessToken: "",
  autoTranscribeByDefault: false,
  deepgramApiKey: "",
  deepgramModel: "nova-3",
  transcriptionLanguage: "zh"
};

describe("product UI helpers", () => {
  it("recognizes supported links before import", () => {
    expect(detectPlatform("https://www.xiaoyuzhoufm.com/episode/abc")?.platform).toBe("xiaoyuzhou");
    expect(detectPlatform("https://b23.tv/example")?.platform).toBe("bilibili");
    expect(detectPlatform("https://youtu.be/example")?.platform).toBe("youtube");
    expect(detectPlatform("https://example.com/article")?.platform).toBe("web");
    expect(detectPlatform("not a url")).toBeUndefined();
  });

  it("turns technical failures into a remedy", () => {
    const error = friendlyImportError(new Error("HTTP 429 too many requests"));
    expect(error.title).toContain("稍等");
    expect(error.remedy).toContain("等待");
  });

  it("describes optional connections honestly", () => {
    const basic = connectionStatus(settings);
    expect(basic.find((item) => item.id === "bilibili")?.label).toBe("基础可用");
    expect(basic.find((item) => item.id === "ai")?.label).toBe("未连接");
    const connected = connectionStatus({ ...settings, aiApiKey: "secret" });
    expect(connected.find((item) => item.id === "ai")?.label).toBe("已连接");
  });
});
