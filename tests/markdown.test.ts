import { describe, expect, it } from "vitest";
import { appendAnnotation, mergeMediaNote, renderMediaNote } from "../src/services/markdown";

describe("renderMediaNote", () => {
  it("renders Base-friendly frontmatter and timestamp links", () => {
    const note = renderMediaNote({
      platform: "bilibili",
      sourceId: "BV1TEST",
      sourceUrl: "https://www.bilibili.com/video/BV1TEST",
      title: "标题: 测试",
      creator: "UP主",
      durationSeconds: 65,
      transcript: [{
        start: 12,
        text: "关键一句",
        href: "https://www.bilibili.com/video/BV1TEST?t=12"
      }]
    }, {
      importedAt: "2026-08-08T00:00:00.000Z",
      aiSummary: "### 核心观点\n\n- 要点"
    });

    expect(note).toContain('source_id: "BV1TEST"');
    expect(note).toContain("status: inbox");
    expect(note).toContain("## AI 知识卡");
    expect(note).toContain("[0:12](https://www.bilibili.com/video/BV1TEST?t=12) 关键一句 ^mi-cue-12000");
    expect(note).toContain("## 我的批注与心得");
  });

  it("preserves user annotations when generated content is refreshed", () => {
    const first = renderMediaNote({
      platform: "web", sourceId: "1", sourceUrl: "https://example.com", title: "旧标题"
    }, { importedAt: "2026-08-08T00:00:00.000Z" });
    const annotated = appendAnnotation(first, "### 我的想法\n\n这段很重要。");
    const next = renderMediaNote({
      platform: "web", sourceId: "1", sourceUrl: "https://example.com", title: "新标题"
    }, { importedAt: "2026-08-09T00:00:00.000Z" });
    const merged = mergeMediaNote(annotated, next);
    expect(merged).toContain("# 新标题");
    expect(merged).toContain("这段很重要。");
  });
});
