import { describe, expect, it, vi } from "vitest";
import { transcribeRemoteAudio } from "../src/services/transcription";
import type { HttpPost, MediaInboxSettings } from "../src/types";

const settings: MediaInboxSettings = {
  outputFolder: "Media Inbox",
  addAiSummaryByDefault: false,
  aiEndpoint: "",
  aiApiKey: "",
  aiModel: "",
  aiPrompt: "",
  bilibiliSessData: "",
  xiaoyuzhouAccessToken: "",
  autoTranscribeByDefault: false,
  deepgramApiKey: "secret",
  deepgramModel: "nova-3",
  transcriptionLanguage: "zh"
};

describe("remote transcription", () => {
  it("turns Deepgram utterances into timestamped cues", async () => {
    const mockPost = vi.fn(async () => ({
      status: 200,
      text: "",
      json: {
        results: {
          utterances: [
            { start: 1.25, end: 3, speaker: 0, transcript: "第一句" },
            { start: 3.5, end: 5, speaker: 1, transcript: "第二句" }
          ]
        }
      }
    }));
    const post = mockPost as unknown as HttpPost;
    const cues = await transcribeRemoteAudio({
      platform: "xiaoyuzhou",
      sourceId: "episode",
      sourceUrl: "https://example.com/episode",
      title: "测试",
      audioUrl: "https://example.com/audio.mp3"
    }, settings, post);

    expect(cues).toEqual([
      { start: 1.25, end: 3, text: "说话人 1：第一句" },
      { start: 3.5, end: 5, text: "说话人 2：第二句" }
    ]);
    expect(mockPost).toHaveBeenCalledWith(
      expect.stringContaining("https://api.deepgram.com/v1/listen?"),
      JSON.stringify({ url: "https://example.com/audio.mp3" }),
      expect.objectContaining({ Authorization: "Token secret" })
    );
  });
});
