import { ItemView, Notice, TFile, WorkspaceLeaf } from "obsidian";
import type MediaInboxPlugin from "./main";
import { connectionStatus } from "./ui-helpers";
import { platformLabel } from "./view-copy";

export const MEDIA_INBOX_VIEW_TYPE = "media-inbox-sync-view";

export class MediaInboxView extends ItemView {
  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: MediaInboxPlugin
  ) {
    super(leaf);
  }

  getViewType(): string {
    return MEDIA_INBOX_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "媒体收件箱";
  }

  getIcon(): string {
    return "inbox";
  }

  async onOpen(): Promise<void> {
    this.render();
  }

  render(): void {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass("media-inbox-hub");

    const masthead = container.createDiv({ cls: "media-inbox-hub-masthead" });
    const copy = masthead.createDiv();
    copy.createDiv({ cls: "media-inbox-eyebrow", text: "MEDIA INBOX SYNC" });
    copy.createEl("h1", { text: "把刚听完、刚看完的内容，送进自己的知识库" });
    copy.createEl("p", { text: "粘贴一个链接。我们先告诉你能获取什么，再写入本地 Markdown。" });
    const primary = masthead.createEl("button", { text: "导入新内容", cls: "mod-cta" });
    primary.addEventListener("click", () => this.plugin.openImportModal());

    const rail = container.createDiv({ cls: "media-inbox-hub-rail" });
    this.railStep(rail, "来源", "识别平台与公开内容", true);
    this.railStep(rail, "逐字稿", "平台字幕或手工补充", false);
    this.railStep(rail, "知识笔记", "写入你的 Vault", false);

    const grid = container.createDiv({ cls: "media-inbox-hub-grid" });
    const recent = grid.createDiv({ cls: "media-inbox-hub-main" });
    const recentHeader = recent.createDiv({ cls: "media-inbox-hub-section-header" });
    const recentCopy = recentHeader.createDiv();
    recentCopy.createEl("h2", { text: "最近导入" });
    recentCopy.createEl("p", { text: "从上次停下的地方继续，不需要重新找链接。" });
    const showAll = recentHeader.createEl("button", { text: "查看全部" });
    showAll.addEventListener("click", () => {
      import("./recent-imports-modal").then(({ RecentImportsModal }) => new RecentImportsModal(this.plugin).open());
    });

    if (!this.plugin.recentImports.length) {
      const empty = recent.createDiv({ cls: "media-inbox-hub-empty" });
      empty.createEl("strong", { text: "你的媒体收件箱还是空的" });
      empty.createEl("p", { text: "从一条真正想留下来的播客或视频开始。基础导入不需要配置账号。" });
      const emptyButton = empty.createEl("button", { text: "导入第一条内容", cls: "mod-cta" });
      emptyButton.addEventListener("click", () => this.plugin.openImportModal());
    } else {
      const list = recent.createDiv({ cls: "media-inbox-hub-list" });
      for (const item of this.plugin.recentImports.slice(0, 8)) {
        const row = list.createDiv({ cls: "media-inbox-hub-item" });
        row.createDiv({ cls: "media-inbox-hub-source", text: platformLabel(item.platform) });
        const itemCopy = row.createDiv();
        itemCopy.createEl("strong", { text: item.title });
        itemCopy.createEl("span", {
          text: [item.creator, item.hasTranscript ? "已整理逐字稿" : "已保存来源信息", item.hasAiSummary ? "含 AI 知识卡" : undefined]
            .filter(Boolean)
            .join(" · ")
        });
        row.createDiv({
          cls: item.warnings.length ? "media-inbox-hub-state is-warning" : "media-inbox-hub-state",
          text: item.warnings.length ? "可补全" : item.created ? "已导入" : "已更新"
        });
        row.addEventListener("click", () => void this.openNote(item.path));
      }
    }

    const aside = grid.createDiv({ cls: "media-inbox-hub-aside" });
    const connectionHeader = aside.createDiv({ cls: "media-inbox-hub-section-header" });
    const connectionCopy = connectionHeader.createDiv();
    connectionCopy.createEl("h2", { text: "增强能力" });
    connectionCopy.createEl("p", { text: "不连接也能导入公开内容。" });
    const statuses = aside.createDiv({ cls: "media-inbox-hub-connections" });
    for (const item of connectionStatus(this.plugin.settings)) {
      const row = statuses.createDiv({ cls: `media-inbox-hub-connection is-${item.state}` });
      const rowCopy = row.createDiv();
      rowCopy.createEl("strong", { text: item.name });
      rowCopy.createEl("span", { text: item.detail });
      row.createDiv({ text: item.label });
    }
    const settingsHint = aside.createDiv({ cls: "media-inbox-hub-local" });
    settingsHint.createEl("strong", { text: "内容留在本地" });
    settingsHint.createEl("p", { text: "媒体笔记写入当前 Vault；插件不建立云端内容库。连接信息可在插件设置中管理。" });
  }

  private railStep(parent: HTMLElement, title: string, detail: string, active: boolean): void {
    const step = parent.createDiv({ cls: active ? "media-inbox-hub-rail-step is-active" : "media-inbox-hub-rail-step" });
    step.createDiv({ cls: "media-inbox-hub-rail-dot" });
    const copy = step.createDiv();
    copy.createEl("strong", { text: title });
    copy.createEl("span", { text: detail });
  }

  private async openNote(path: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) {
      new Notice("这篇笔记可能已移动或删除。", 5000);
      return;
    }
    await this.app.workspace.getLeaf(false).openFile(file);
  }
}
