import type { MediaPlatform } from "./types";

export function platformLabel(platform: MediaPlatform): string {
  return {
    xiaoyuzhou: "小宇宙",
    bilibili: "B站",
    youtube: "YouTube",
    web: "网页"
  }[platform];
}
