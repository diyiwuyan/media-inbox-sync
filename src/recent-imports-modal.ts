import { Modal, Notice, TFile } from "obsidian";
import type MediaInboxPlugin from "./main";
import { platformLabel } from "./view-copy";

export class RecentImportsModal extends Modal {
  constructor(private readonly plugin: MediaInboxPlugin) {
    super(plugin.app);
  }

  onOpen(): void {
    this.modalEl.addClass("media-inbox-recent-modal");
    this.render();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private render(): void {
    const { contentEl } = this;
    contentEl.empty();
    const header = contentEl.createDiv({ cls: "media-inbox-section-header" });
    const copy = header.createDiv();
    copy.createDiv({ cls: "media-inbox-eyebrow", text: "最近导入" });
    copy.createEl("h2", { text: "继续整理你的媒体收件箱" });
    const importButton = header.createEl("button", { text: "导入新内容", cls: "mod-cta" });
    importButton.addEventListener("click", () => {
      this.close();
      this.plugin.openImportModal();
    });

    if (!this.plugin.recentImports.length) {
      const empty = contentEl.createDiv({ cls: "media-inbox-empty" });
      empty.createEl("strong", { text: "还没有导入记录" });
      empty.createEl("p", { text: "导入完成后，这里会保留最近结果的快捷入口；清空记录不会删除笔记。" });
      return;
    }

    const list = contentEl.createDiv({ cls: "media-inbox-recent-list" });
    for (const item of this.plugin.recentImports.slice(0, 20)) {
      const row = list.createDiv({ cls: "media-inbox-recent-item" });
      row.createDiv({ cls: `media-inbox-platform-mark is-${item.platform}`, text: platformLabel(item.platform).slice(0, 1) });
      const details = row.createDiv({ cls: "media-inbox-recent-copy" });
      details.createEl("strong", { text: item.title });
      details.createEl("span", {
        text: [platformLabel(item.platform), item.creator, this.relativeTime(item.importedAt)].filter(Boolean).join(" · ")
      });
      const badges = details.createDiv({ cls: "media-inbox-inline-badges" });
      if (item.hasTranscript) badges.createSpan({ text: "含逐字稿" });
      if (item.hasAiSummary) badges.createSpan({ text: "含 AI 知识卡" });
      if (item.warnings.length) badges.createSpan({ text: "部分完成", cls: "is-warning" });
      const actions = row.createDiv({ cls: "media-inbox-recent-actions" });
      const again = actions.createEl("button", { text: "重新导入" });
      again.addEventListener("click", () => {
        this.close();
        this.plugin.openImportModal(item.sourceUrl);
      });
      const open = actions.createEl("button", { text: "打开笔记", cls: "mod-cta" });
      open.addEventListener("click", () => void this.openNote(item.path));
    }

    const footer = contentEl.createDiv({ cls: "media-inbox-recent-footer" });
    footer.createSpan({ text: "这里只保存最近 50 条快捷记录，不影响实际笔记。" });
    const clear = footer.createEl("button", { text: "清空记录" });
    clear.addEventListener("click", () => void this.clearHistory());
  }

  private async openNote(path: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) {
      new Notice("这篇笔记可能已移动或删除。", 5000);
      return;
    }
    await this.app.workspace.getLeaf(false).openFile(file);
    this.close();
  }

  private async clearHistory(): Promise<void> {
    await this.plugin.clearRecentImports();
    new Notice("最近导入记录已清空，笔记没有被删除。", 4000);
    this.render();
  }

  private relativeTime(iso: string): string {
    const elapsed = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(elapsed) || elapsed < 0) return "刚刚";
    const minutes = Math.floor(elapsed / 60_000);
    if (minutes < 1) return "刚刚";
    if (minutes < 60) return `${minutes} 分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} 小时前`;
    const days = Math.floor(hours / 24);
    return days < 30 ? `${days} 天前` : iso.slice(0, 10);
  }
}
