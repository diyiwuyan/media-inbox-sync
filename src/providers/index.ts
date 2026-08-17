import type { HttpGet, HttpPost, MediaProvider } from "../types";
import { BilibiliProvider } from "./bilibili";
import { WebProvider } from "./web";
import { XiaoyuzhouProvider } from "./xiaoyuzhou";
import { YouTubeProvider } from "./youtube";

export function createProviders(
  httpGet: HttpGet,
  httpPost: HttpPost,
  bilibiliSessData: string,
  xiaoyuzhouAccessToken: string
): MediaProvider[] {
  return [
    new XiaoyuzhouProvider(httpGet, httpPost, xiaoyuzhouAccessToken),
    new BilibiliProvider(httpGet, bilibiliSessData),
    new YouTubeProvider(httpGet),
    new WebProvider(httpGet)
  ];
}

export function providerForUrl(providers: MediaProvider[], url: URL): MediaProvider {
  const provider = providers.find((candidate) => candidate.supports(url));
  if (!provider) throw new Error("暂不支持这个链接。");
  return provider;
}
