import type { MediaInboxSettings, MediaPlatform } from "./types";

export interface PlatformDetection {
  platform: MediaPlatform;
  label: string;
  detail: string;
}

export interface FriendlyError {
  title: string;
  message: string;
  remedy: string;
  technicalDetail?: string;
}

export function detectPlatform(rawValue: string): PlatformDetection | undefined {
  const value = rawValue.trim();
  if (!value) return undefined;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  const host = url.hostname.toLowerCase();
  if (host.endsWith("xiaoyuzhoufm.com")) {
    return { platform: "xiaoyuzhou", label: "小宇宙", detail: "将读取单集信息、Shownotes、音频和可用逐字稿" };
  }
  if (host.endsWith("bilibili.com") || host.endsWith("b23.tv")) {
    return { platform: "bilibili", label: "B站", detail: "将读取视频信息，并在有字幕时生成时间戳逐字稿" };
  }
  if (host.endsWith("youtube.com") || host.endsWith("youtu.be")) {
    return { platform: "youtube", label: "YouTube", detail: "将读取公开视频信息；可粘贴逐字稿一起整理" };
  }
  if (url.protocol === "http:" || url.protocol === "https:") {
    return { platform: "web", label: "网页", detail: "将读取标题、简介、封面和公开页面信息" };
  }
  return undefined;
}

export function friendlyImportError(error: unknown): FriendlyError {
  const technicalDetail = error instanceof Error ? error.message : String(error);
  const lower = technicalDetail.toLowerCase();
  if (lower.includes("完整的 http")) {
    return {
      title: "这个链接还不完整",
      message: "请粘贴以 http:// 或 https:// 开头的完整媒体链接。",
      remedy: "回到原平台，使用“分享 → 复制链接”后再试。",
      technicalDetail
    };
  }
  if (lower.includes("bv 号") || lower.includes("视频信息读取失败")) {
    return {
      title: "暂时读不到这个 B站视频",
      message: "链接可能已失效、视频不可公开访问，或平台临时限制了请求。",
      remedy: "先在浏览器确认视频能正常播放，再复制标准的 bilibili.com/video/BV… 链接。",
      technicalDetail
    };
  }
  if (lower.includes("小宇宙页面读取失败") || lower.includes("单集 id")) {
    return {
      title: "暂时读不到这个小宇宙单集",
      message: "单集可能已下架、仅特定账号可见，或链接格式不完整。",
      remedy: "请从小宇宙单集详情页重新复制分享链接。",
      technicalDetail
    };
  }
  if (lower.includes("429") || lower.includes("限流") || lower.includes("too many")) {
    return {
      title: "平台让我们稍等一下",
      message: "短时间导入次数较多，平台触发了访问频率限制。",
      remedy: "等待几分钟后重试；不需要重复修改设置。",
      technicalDetail
    };
  }
  if (lower.includes("401") || lower.includes("403") || lower.includes("登录") || lower.includes("token")) {
    return {
      title: "这部分内容需要账号权限",
      message: "公开信息仍可导入，但字幕或逐字稿需要重新连接对应平台。",
      remedy: "打开插件设置，检查平台连接信息后再试。",
      technicalDetail
    };
  }
  if (lower.includes("network") || lower.includes("fetch") || lower.includes("timeout")) {
    return {
      title: "网络连接没有完成",
      message: "插件暂时无法连接内容平台。你的 Vault 和已有笔记没有受到影响。",
      remedy: "检查网络后重试一次。",
      technicalDetail
    };
  }
  return {
    title: "这次导入没有完成",
    message: "链接或平台返回了未预期的内容，已有笔记不会被删除。",
    remedy: "检查链接后重试；如果持续失败，可展开技术详情反馈给开发者。",
    technicalDetail
  };
}

export function connectionStatus(settings: MediaInboxSettings): Array<{
  id: "ai" | "transcription" | "bilibili" | "xiaoyuzhou";
  name: string;
  state: "connected" | "basic" | "optional";
  label: string;
  detail: string;
}> {
  return [
    settings.aiApiKey.trim()
      ? { id: "ai", name: "AI 知识卡", state: "connected", label: "已连接", detail: `使用 ${settings.aiModel || "已配置模型"}` }
      : { id: "ai", name: "AI 知识卡", state: "optional", label: "未连接", detail: "不影响原始内容导入" },
    settings.deepgramApiKey.trim()
      ? { id: "transcription", name: "云端转写", state: "connected", label: "已连接", detail: `使用 ${settings.deepgramModel || "Deepgram"}` }
      : { id: "transcription", name: "云端转写", state: "optional", label: "未连接", detail: "平台没有字幕时可选使用" },
    settings.bilibiliSessData.trim()
      ? { id: "bilibili", name: "B站字幕", state: "connected", label: "已连接", detail: "可读取账号有权访问的字幕" }
      : { id: "bilibili", name: "B站字幕", state: "basic", label: "基础可用", detail: "公开视频信息可直接导入" },
    settings.xiaoyuzhouAccessToken.trim()
      ? { id: "xiaoyuzhou", name: "小宇宙逐字稿", state: "connected", label: "已连接", detail: "可尝试读取官方逐字稿" }
      : { id: "xiaoyuzhou", name: "小宇宙逐字稿", state: "basic", label: "基础可用", detail: "单集信息和 Shownotes 可直接导入" }
  ];
}
