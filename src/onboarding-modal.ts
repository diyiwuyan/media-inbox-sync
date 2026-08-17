import { Modal } from "obsidian";
import type MediaInboxPlugin from "./main";

export class OnboardingModal extends Modal {
  constructor(private readonly plugin: MediaInboxPlugin) {
    super(plugin.app);
  }

  onOpen(): void {
    this.modalEl.addClass("media-inbox-onboarding-modal");
    const { contentEl } = this;
    contentEl.addClass("media-inbox-onboarding");

    contentEl.createDiv({ cls: "media-inbox-eyebrow", text: "MEDIA INBOX SYNC" });
    contentEl.createEl("h1", { text: "把听过、看过的内容，变成真正能用的笔记" });
    contentEl.createEl("p", {
      cls: "media-inbox-onboarding-lead",
      text: "粘贴一个小宇宙、B站、YouTube 或网页链接，我们会尽可能带回简介、字幕和时间戳，再整理成本地 Markdown。"
    });

    const flow = contentEl.createDiv({ cls: "media-inbox-flow" });
    this.flowStep(flow, "01", "粘贴链接", "自动识别平台与可用内容");
    this.flowStep(flow, "02", "整理内容", "字幕优先，AI 和手工逐字稿可选");
    this.flowStep(flow, "03", "写入 Vault", "本地 Markdown，可搜索、双链和 Base 筛选");

    const privacy = contentEl.createDiv({ cls: "media-inbox-local-note" });
    privacy.createEl("strong", { text: "你的内容库仍然属于你" });
    privacy.createEl("span", { text: "笔记直接保存在当前 Vault，本插件不建立云端内容库。" });

    const actions = contentEl.createDiv({ cls: "media-inbox-actions media-inbox-onboarding-actions" });
    const later = actions.createEl("button", { text: "先看看设置" });
    later.addEventListener("click", () => this.close());
    const start = actions.createEl("button", { text: "导入第一条内容", cls: "mod-cta" });
    start.addEventListener("click", () => {
      this.close();
      this.plugin.openImportModal();
    });
  }

  onClose(): void {
    this.contentEl.empty();
    void this.plugin.completeOnboarding();
  }

  private flowStep(parent: HTMLElement, index: string, title: string, detail: string): void {
    const step = parent.createDiv({ cls: "media-inbox-flow-step" });
    step.createDiv({ cls: "media-inbox-flow-index", text: index });
    const copy = step.createDiv();
    copy.createEl("strong", { text: title });
    copy.createEl("span", { text: detail });
  }
}
