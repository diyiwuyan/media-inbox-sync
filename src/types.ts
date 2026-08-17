export type MediaPlatform = "xiaoyuzhou" | "bilibili" | "youtube" | "web";

export interface TranscriptCue {
  start: number;
  end?: number;
  text: string;
  href?: string;
}

export interface MediaItem {
  platform: MediaPlatform;
  sourceId: string;
  sourceUrl: string;
  title: string;
  creator?: string;
  collection?: string;
  description?: string;
  coverUrl?: string;
  audioUrl?: string;
  publishedAt?: string;
  durationSeconds?: number;
  transcript?: TranscriptCue[];
  tags?: string[];
}

export interface ImportOptions {
  manualTranscript?: string;
  generateAiSummary?: boolean;
  autoTranscribe?: boolean;
  onProgress?: (event: ImportProgressEvent) => void;
}

export interface ImportResult {
  path: string;
  created: boolean;
  media: MediaItem;
  aiSummaryGenerated: boolean;
  transcriptSource: "platform" | "asr" | "manual" | "none";
  warnings: string[];
}

export type ImportStage = "recognizing" | "reading" | "transcribing" | "enhancing" | "writing" | "complete";

export interface ImportProgressEvent {
  stage: ImportStage;
  message: string;
}

export interface RecentImport {
  sourceId: string;
  sourceUrl: string;
  platform: MediaPlatform;
  title: string;
  creator?: string;
  path: string;
  importedAt: string;
  created: boolean;
  hasTranscript: boolean;
  hasAiSummary: boolean;
  warnings: string[];
}

export interface HttpResponse<T = unknown> {
  status: number;
  text: string;
  json?: T;
}

export type HttpGet = <T = unknown>(url: string, headers?: Record<string, string>) => Promise<HttpResponse<T>>;
export type HttpPost = <T = unknown>(
  url: string,
  body: string,
  headers?: Record<string, string>
) => Promise<HttpResponse<T>>;

export interface MediaProvider {
  readonly platform: MediaPlatform;
  supports(url: URL): boolean;
  fetch(url: URL): Promise<MediaItem>;
}

export interface MediaInboxSettings {
  outputFolder: string;
  addAiSummaryByDefault: boolean;
  aiEndpoint: string;
  aiApiKey: string;
  aiModel: string;
  aiPrompt: string;
  bilibiliSessData: string;
  xiaoyuzhouAccessToken: string;
  autoTranscribeByDefault: boolean;
  deepgramApiKey: string;
  deepgramModel: string;
  transcriptionLanguage: string;
}

export interface MediaInboxPluginData {
  settings: MediaInboxSettings;
  recentImports: RecentImport[];
  onboardingCompleted: boolean;
  storageSchemaVersion?: number;
}
