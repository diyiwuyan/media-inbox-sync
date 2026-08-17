import { Modal, Notice, TFile } from "obsidian";
import type MediaInboxPlugin from "./main";
import { RecentImportsModal } from "./recent-imports-modal";
import type { ImportProgressEvent, ImportResult, ImportStage } from "./types";
import { detectPlatform, friendlyImportError } from "./ui-helpers";
import { platformLabel } from "./view-copy";

const STAGE_ORDER: ImportStage[] = ["recognizing", "reading", "transcribing", "enhancing", "writing", "complete"];

export class ImportMediaModal extends Modal {
  private url: string;
  private manualTranscript = "";
  private generateAiSummary: boolean;
  private autoTranscribe: boolean;
  private detectionEl?: HTMLElement;
  private submitButton?: HTMLButtonElement;
  private progressEls = new Map<ImportStage, HTMLElement>();

  constructor(
    private readonly plugin: MediaInboxPlugin,
    prefillUrl = ""
  ) {
    super(plugin.app);
    this.url = prefillUrl;
    this.generateAiSummary = plugin.settings.addAiSummaryByDefault && Boolean(plugin.settings.aiApiKey.trim());
    this.autoTranscribe = plugin.settings.autoTranscribeByDefault && Boolean(plugin.settings.deepgramApiKey.trim());
  }

  onOpen(): void {
    this.modalEl.addClass("media-inbox-import-modal");
    this.renderForm();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private renderForm(): void {
    const { contentEl } = this;
    contentEl.empty();
    this.progressEls.clear();

    const header = contentEl.createDiv({ cls: "media-inbox-import-header" });
    header.createDiv({ cls: "media-inbox-eyebrow", text: "新建媒体笔记" });
    header.createEl("h2", { text: "粘贴链接，其余交给 Media Inbox" });
    header.createEl("p", { text: "先保存原始内容，再按需添加逐字稿和 AI 知识卡。没有配置账号或 AI 也能正常导入。" });

    const platformRail = contentEl.createDiv({ cls: "media-inbox-platform-rail" });
    ["小宇宙", "B站", "YouTube", "网页"].forEach((name) => platformRail.createSpan({ text: name }));

    const field = contentEl.createDiv({ cls: "media-inbox-url-field" });
    field.createEl("label", { text: "媒体链接" });
    const input = field.createEl("input");
    input.type = "url";
    input.placeholder = "在这里粘贴小宇宙、B站、YouTube 或网页链接";
    input.value = this.url;
    input.autocomplete = "off";
    input.addEventListener("input", () => {
      this.url = input.value;
      this.updateDetection();
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) void this.submit();
    });

    this.detectionEl = contentEl.createDiv({ cls: "media-inbox-detection" });
    this.updateDetection();

    const options = contentEl.createDiv({ cls: "media-inbox-options" });
    const aiOption = options.createDiv({ cls: "media-inbox-option" });
    const aiCopy = aiOption.createDiv();
    aiCopy.createEl("strong", { text: "生成 AI 知识卡" });
    const aiReady = Boolean(this.plugin.settings.aiApiKey.trim());
    aiCopy.createEl("span", { text: aiReady ? `使用 ${this.plugin.settings.aiModel}` : "AI 尚未连接，仍可先导入原始内容" });
    const aiToggle = aiOption.createEl("input");
    aiToggle.type = "checkbox";
    aiToggle.checked = this.generateAiSummary;
    aiToggle.disabled = !aiReady;
    aiToggle.addEventListener("change", () => { this.generateAiSummary = aiToggle.checked; });

    const asrOption = options.createDiv({ cls: "media-inbox-option" });
    const asrCopy = asrOption.createDiv();
    asrCopy.createEl("strong", { text: "没有字幕时自动转写" });
    const asrReady = Boolean(this.plugin.settings.deepgramApiKey.trim());
    asrCopy.createEl("span", { text: asrReady ? "使用 Deepgram；长音频可能产生费用" : "尚未配置 Deepgram，仍可导入 Shownotes" });
    const asrToggle = asrOption.createEl("input");
    asrToggle.type = "checkbox";
    asrToggle.checked = this.autoTranscribe;
    asrToggle.disabled = !asrReady;
    asrToggle.addEventListener("change", () => { this.autoTranscribe = asrToggle.checked; });
    if (asrReady) {
      const privacy = options.createDiv({ cls: "media-inbox-local-inline" });
      privacy.createSpan({ text: "开启后，公开音频 URL 会发送给 Deepgram 处理。" });
    }

    const advanced = contentEl.createEl("details", { cls: "media-inbox-advanced" });
    advanced.createEl("summary", { text: "没有字幕？粘贴自己的逐字稿" });
    const transcriptWrap = advanced.createDiv({ cls: "media-inbox-transcript-field" });
    transcriptWrap.createEl("p", { text: "平台字幕不可用时，粘贴文本仍然可以生成完整笔记。" });
    const textarea = transcriptWrap.createEl("textarea");
    textarea.placeholder = "可选：粘贴逐字稿、讲稿或听课记录…";
    textarea.value = this.manualTranscript;
    textarea.addEventListener("input", () => { this.manualTranscript = textarea.value; });

    const localNote = contentEl.createDiv({ cls: "media-inbox-local-inline" });
    localNote.createEl("strong", { text: "本地优先" });
    localNote.createSpan({ text: `笔记将写入 ${this.plugin.settings.outputFolder}/，相同来源会更新原笔记。` });

    const actions = contentEl.createDiv({ cls: "media-inbox-actions" });
    const recent = actions.createEl("button", { text: "查看最近导入" });
    recent.addEventListener("click", () => {
      this.close();
      new RecentImportsModal(this.plugin).open();
    });
    this.submitButton = actions.createEl("button", { text: "开始导入", cls: "mod-cta" });
    this.submitButton.addEventListener("click", () => void this.submit());

    window.setTimeout(() => input.focus(), 20);
  }

  private updateDetection(): void {
    if (!this.detectionEl) return;
    this.detectionEl.empty();
    this.detectionEl.removeClass("is-error");
    const detection = detectPlatform(this.url);
    if (!this.url.trim()) {
      this.detectionEl.createSpan({ text: "粘贴后会自动识别平台和可获取内容。" });
      this.detectionEl.removeClass("is-detected");
      return;
    }
    if (!detection) {
      this.detectionEl.createSpan({ text: "等待完整链接…" });
      this.detectionEl.removeClass("is-detected");
      return;
    }
    this.detectionEl.addClass("is-detected");
    this.detectionEl.createDiv({ cls: `media-inbox-platform-mark is-${detection.platform}`, text: detection.label.slice(0, 1) });
    const copy = this.detectionEl.createDiv();
    copy.createEl("strong", { text: `已识别：${detection.label}` });
    copy.createEl("span", { text: detection.detail });
  }

  private async submit(): Promise<void> {
    if (this.submitButton?.disabled) return;
    const detection = detectPlatform(this.url);
    if (!detection) {
      this.renderInlineError("请先粘贴一个完整的 http(s) 链接。");
      return;
    }
    this.renderProgress(detection.label);
    try {
      const result = await this.plugin.importer().importUrl(this.url, {
        manualTranscript: this.manualTranscript,
        generateAiSummary: this.generateAiSummary,
        autoTranscribe: this.autoTranscribe,
        onProgress: (event) => this.updateProgress(event)
      });
      await this.plugin.recordImport(result);
      this.renderSuccess(result);
    } catch (error) {
      this.renderFailure(error);
    }
  }

  private renderProgress(platform: string): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createDiv({ cls: "media-inbox-eyebrow", text: `正在处理 ${platform} 内容` });
    contentEl.createEl("h2", { text: "把内容安稳地放进你的 Vault" });
    contentEl.createEl("p", { cls: "media-inbox-progress-lead", text: "你可以看到每一步。即使 AI 失败，原始内容仍会继续保存。" });
    const list = contentEl.createDiv({ cls: "media-inbox-progress-list" });
    const definitions: Array<[ImportStage, string]> = [
      ["recognizing", "识别链接与平台"],
      ["reading", "读取元数据与可用字幕"],
      ["transcribing", this.autoTranscribe ? "无字幕时云端转写" : "云端转写（未开启）"],
      ["enhancing", this.generateAiSummary ? "生成 AI 知识卡" : "AI 知识卡（未开启）"],
      ["writing", "写入本地 Markdown"]
    ];
    for (const [stage, label] of definitions) {
      const row = list.createDiv({ cls: "media-inbox-progress-step" });
      row.createDiv({ cls: "media-inbox-progress-dot" });
      row.createSpan({ text: label });
      if (stage === "enhancing" && !this.generateAiSummary) row.addClass("is-skipped");
      if (stage === "transcribing" && !this.autoTranscribe) row.addClass("is-skipped");
      this.progressEls.set(stage, row);
    }
    this.updateProgress({ stage: "recognizing", message: "正在识别链接和内容平台…" });
  }

  private updateProgress(event: ImportProgressEvent): void {
    const currentIndex = STAGE_ORDER.indexOf(event.stage);
    for (const [stage, element] of this.progressEls) {
      const index = STAGE_ORDER.indexOf(stage);
      element.toggleClass("is-done", index < currentIndex);
      element.toggleClass("is-active", index === currentIndex);
      if (stage === event.stage) element.setAttribute("data-detail", event.message);
    }
  }

  private renderSuccess(result: ImportResult): void {
    const { contentEl } = this;
    contentEl.empty();
    const status = contentEl.createDiv({ cls: "media-inbox-result-mark" });
    status.createSpan({ text: "完成" });
    contentEl.createEl("h2", { text: result.created ? "新笔记已经进入收件箱" : "原笔记已经更新" });
    contentEl.createEl("p", { cls: "media-inbox-result-title", text: result.media.title });

    const captured = contentEl.createDiv({ cls: "media-inbox-captured" });
    this.captureItem(captured, "来源信息", true, platformLabel(result.media.platform));
    this.captureItem(
      captured,
      "逐字稿",
      result.transcriptSource !== "none",
      result.transcriptSource === "manual"
        ? "使用手工逐字稿"
        : result.transcriptSource === "asr"
          ? `云端转写了 ${result.media.transcript?.length || 0} 个时间片段`
        : result.transcriptSource === "platform"
          ? `${result.media.transcript?.length || 0} 个时间片段`
          : "本次来源未提供"
    );
    this.captureItem(captured, "AI 知识卡", result.aiSummaryGenerated, result.aiSummaryGenerated ? "已生成" : "未生成");

    if (result.warnings.length) {
      const warning = contentEl.createDiv({ cls: "media-inbox-warning" });
      warning.createEl("strong", { text: "内容已保存，但有一项没有完成" });
      warning.createEl("p", { text: result.warnings[0] });
    }

    const path = contentEl.createDiv({ cls: "media-inbox-path" });
    path.createSpan({ text: "保存位置" });
    path.createEl("code", { text: result.path });

    const actions = contentEl.createDiv({ cls: "media-inbox-actions" });
    const another = actions.createEl("button", { text: "继续导入" });
    another.addEventListener("click", () => {
      this.url = "";
      this.manualTranscript = "";
      this.autoTranscribe = this.plugin.settings.autoTranscribeByDefault && Boolean(this.plugin.settings.deepgramApiKey.trim());
      this.renderForm();
    });
    const open = actions.createEl("button", { text: "打开笔记", cls: "mod-cta" });
    open.addEventListener("click", () => void this.openResult(result.path));
  }

  private renderFailure(error: unknown): void {
    const friendly = friendlyImportError(error);
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createDiv({ cls: "media-inbox-result-mark is-error", text: "未完成" });
    contentEl.createEl("h2", { text: friendly.title });
    contentEl.createEl("p", { cls: "media-inbox-result-title", text: friendly.message });
    const remedy = contentEl.createDiv({ cls: "media-inbox-remedy" });
    remedy.createEl("strong", { text: "可以这样处理" });
    remedy.createEl("p", { text: friendly.remedy });
    if (friendly.technicalDetail) {
      const details = contentEl.createEl("details", { cls: "media-inbox-technical" });
      details.createEl("summary", { text: "技术详情" });
      details.createEl("code", { text: friendly.technicalDetail });
    }
    const actions = contentEl.createDiv({ cls: "media-inbox-actions" });
    const close = actions.createEl("button", { text: "稍后再试" });
    close.addEventListener("click", () => this.close());
    const retry = actions.createEl("button", { text: "返回修改链接", cls: "mod-cta" });
    retry.addEventListener("click", () => this.renderForm());
  }

  private renderInlineError(message: string): void {
    if (!this.detectionEl) return;
    this.detectionEl.empty();
    this.detectionEl.removeClass("is-detected");
    this.detectionEl.addClass("is-error");
    this.detectionEl.createSpan({ text: message });
  }

  private captureItem(parent: HTMLElement, label: string, success: boolean, detail: string): void {
    const item = parent.createDiv({ cls: `media-inbox-captured-item ${success ? "is-present" : "is-missing"}` });
    item.createDiv({ cls: "media-inbox-captured-state", text: success ? "已收录" : "未收录" });
    item.createEl("strong", { text: label });
    item.createEl("span", { text: detail });
  }

  private async openResult(path: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) {
      new Notice("笔记可能已移动，请在文件列表中查找。", 5000);
      return;
    }
    await this.app.workspace.getLeaf(false).openFile(file);
    this.close();
  }
}
