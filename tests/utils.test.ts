import { describe, expect, it } from "vitest";
import { metaContent, safeFileName, secondsToClock, stripHtml } from "../src/utils";

describe("utilities", () => {
  it("extracts metadata regardless of attribute order", () => {
    expect(metaContent('<meta name="description" property="og:description" content="A &amp; B">', "og:description"))
      .toBe("A & B");
  });

  it("cleans filenames and HTML", () => {
    expect(safeFileName('A/B: C?')).toBe("A B C");
    expect(stripHtml("<p>第一段</p><p>第二段</p>")).toBe("第一段\n\n第二段");
  });

  it("formats timestamps", () => {
    expect(secondsToClock(65)).toBe("1:05");
    expect(secondsToClock(3661)).toBe("1:01:01");
  });
});
