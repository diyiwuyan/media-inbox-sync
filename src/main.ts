import { Notice, Plugin, requestUrl } from "obsidian";
import { openAnnotationForActiveNote } from "./annotation-modal";
import { ImportMediaModal } from "./import-modal";
import { MEDIA_INBOX_VIEW_TYPE, MediaInboxView } from "./media-inbox-view";
import { OnboardingModal } from "./onboarding-modal";
import { RecentImportsModal } from "./recent-imports-modal";
import { MediaImporter } from "./services/importer";
import { organizeMediaLibrary } from "./services/library";
import { DEFAULT_SETTINGS, MediaInboxSettingTab } from "./settings";
import type {
  HttpGet,
  HttpPost,
  ImportResult,
  MediaInboxPluginData,
  MediaInboxSettings,
  RecentImport
} from "./types";

export default class MediaInboxPlugin extends Plugin {
  settings: MediaInboxSettings = DEFAULT_SETTINGS;
  recentImports: RecentImport[] = [];
  onboardingCompleted = false;
  storageSchemaVersion = 1;

  async onload(): Promise<void> {
    await this.loadPluginData();

    this.registerView(
      MEDIA_INBOX_VIEW_TYPE,
      (leaf) => new MediaInboxView(leaf, this)
    );

    this.addRibbonIcon("inbox", "打开媒体收件箱", () => {
      void this.activateHub();
    });

    this.addCommand({
      id: "open-media-inbox",
      name: "打开媒体收件箱",
      callback: () => void this.activateHub()
    });

    this.addCommand({
      id: "import-media-url",
      name: "导入小宇宙 / B站 / YouTube / 网页链接",
      callback: () => this.openImportModal()
    });

    this.addCommand({
      id: "show-recent-imports",
      name: "查看最近导入",
      callback: () => new RecentImportsModal(this).open()
    });

    this.addCommand({
      id: "show-getting-started",
      name: "打开入门引导",
      callback: () => new OnboardingModal(this).open()
    });

    this.addCommand({
      id: "add-transcript-annotation",
      name: "为选中逐字稿添加批注",
      callback: () => openAnnotationForActiveNote(this)
    });

    this.addCommand({
      id: "organize-media-library",
      name: "整理已有媒体笔记的目录和文件名",
      callback: () => void this.organizeLibrary(true)
    });

    this.addSettingTab(new MediaInboxSettingTab(this.app, this));
    this.app.workspace.onLayoutReady(() => {
      if (this.storageSchemaVersion < 2) void this.organizeLibrary(false);
      if (!this.onboardingCompleted) new OnboardingModal(this).open();
    });
  }

  openImportModal(prefillUrl = ""): void {
    new ImportMediaModal(this, prefillUrl).open();
  }

  async activateHub(): Promise<void> {
    let leaf = this.app.workspace.getLeavesOfType(MEDIA_INBOX_VIEW_TYPE)[0];
    if (!leaf) {
      leaf = this.app.workspace.getLeaf(true);
      await leaf.setViewState({ type: MEDIA_INBOX_VIEW_TYPE, active: true });
    }
    await this.app.workspace.revealLeaf(leaf);
  }

  importer(): MediaImporter {
    return new MediaImporter(this.app, this.settings, this.httpGet, this.httpPost);
  }

  async loadPluginData(): Promise<void> {
    const raw: unknown = await this.loadData();
    if (raw && typeof raw === "object" && "settings" in raw) {
      const data = raw as Partial<MediaInboxPluginData>;
      this.settings = Object.assign({}, DEFAULT_SETTINGS, data.settings || {});
      this.recentImports = Array.isArray(data.recentImports) ? data.recentImports.slice(0, 50) : [];
      this.onboardingCompleted = Boolean(data.onboardingCompleted);
      this.storageSchemaVersion = Number(data.storageSchemaVersion || 1);
      return;
    }
    this.settings = Object.assign({}, DEFAULT_SETTINGS, raw || {});
  }

  async saveSettings(): Promise<void> {
    await this.savePluginData();
  }

  async recordImport(result: ImportResult): Promise<void> {
    const entry: RecentImport = {
      sourceId: result.media.sourceId,
      sourceUrl: result.media.sourceUrl,
      platform: result.media.platform,
      title: result.media.title,
      creator: result.media.creator,
      path: result.path,
      importedAt: new Date().toISOString(),
      created: result.created,
      hasTranscript: result.transcriptSource !== "none",
      hasAiSummary: result.aiSummaryGenerated,
      warnings: result.warnings
    };
    const key = `${entry.platform}:${entry.sourceId}`;
    this.recentImports = [
      entry,
      ...this.recentImports.filter((item) => `${item.platform}:${item.sourceId}` !== key)
    ].slice(0, 50);
    await this.savePluginData();
    this.refreshHubViews();
  }

  async clearRecentImports(): Promise<void> {
    this.recentImports = [];
    await this.savePluginData();
    this.refreshHubViews();
  }

  async completeOnboarding(): Promise<void> {
    this.onboardingCompleted = true;
    await this.savePluginData();
  }

  async organizeLibrary(showResult = true): Promise<void> {
    try {
      const result = await organizeMediaLibrary(this.app, this.settings);
      if (result.pathMap.size) {
        this.recentImports = this.recentImports.map((item) => ({
          ...item,
          path: result.pathMap.get(item.path) || item.path
        }));
      }
      this.storageSchemaVersion = 2;
      await this.savePluginData();
      this.refreshHubViews();
      if (showResult || result.moved) {
        new Notice(result.moved ? `已整理 ${result.moved} 篇媒体笔记。` : "媒体笔记已经是最新目录结构。", 5000);
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      new Notice(`整理媒体笔记失败：${detail}`, 7000);
    }
  }

  private async savePluginData(): Promise<void> {
    const data: MediaInboxPluginData = {
      settings: this.settings,
      recentImports: this.recentImports,
      onboardingCompleted: this.onboardingCompleted,
      storageSchemaVersion: this.storageSchemaVersion
    };
    await this.saveData(data);
  }

  private refreshHubViews(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(MEDIA_INBOX_VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof MediaInboxView) view.render();
    }
  }

  private readonly httpGet: HttpGet = async <T>(url: string, headers?: Record<string, string>) => {
    const response = await requestUrl({ url, method: "GET", headers });
    let json: T | undefined;
    try {
      json = response.json as T;
    } catch {
      json = undefined;
    }
    return {
      status: response.status,
      text: response.text,
      json
    };
  };

  private readonly httpPost: HttpPost = async <T>(
    url: string,
    body: string,
    headers?: Record<string, string>
  ) => {
    const response = await requestUrl({ url, method: "POST", headers, body });
    let json: T | undefined;
    try {
      json = response.json as T;
    } catch {
      json = undefined;
    }
    return {
      status: response.status,
      text: response.text,
      json
    };
  };
}
