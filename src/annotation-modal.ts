import { MarkdownView, Modal, Notice, Setting, TFile } from "obsidian";
import type MediaInboxPlugin from "./main";
import { appendAnnotation } from "./services/markdown";

export class AddAnnotationModal extends Modal {
  private thought = "";
  private quote: string;

  constructor(
    plugin: MediaInboxPlugin,
    private readonly file: TFile,
    selectedText: string,
    private readonly sourceLine: string
  ) {
    super(plugin.app);
    this.quote = selectedText.trim() || sourceLine.replace(/\s+\^mi-cue-\d+\s*$/, "").trim();
  }

  onOpen(): void {
    this.contentEl.empty();
    this.contentEl.createDiv({ cls: "media-inbox-eyebrow", text: "逐字稿批注" });
    this.contentEl.createEl("h2", { text: "记录这段话带来的想法" });
    this.contentEl.createEl("p", { text: "原文和时间锚点会一起保存；以后重新同步逐字稿时，心得不会被覆盖。" });

    new Setting(this.contentEl)
      .setName("引用原文")
      .addTextArea((input) => input.setValue(this.quote).onChange((value) => { this.quote = value; }));

    new Setting(this.contentEl)
      .setName("我的心得")
      .setDesc("可以写判断、疑问、行动项或延伸链接。")
      .addTextArea((input) => {
        input.inputEl.rows = 6;
        input.setPlaceholder("这段内容让我想到……").onChange((value) => { this.thought = value; });
        window.setTimeout(() => input.inputEl.focus(), 30);
      });

    const actions = this.contentEl.createDiv({ cls: "media-inbox-actions" });
    const cancel = actions.createEl("button", { text: "取消" });
    cancel.addEventListener("click", () => this.close());
    const save = actions.createEl("button", { text: "保存批注", cls: "mod-cta" });
    save.addEventListener("click", () => void this.save());
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private async save(): Promise<void> {
    if (!this.thought.trim()) {
      new Notice("请先写下心得。", 3000);
      return;
    }
    const blockId = this.sourceLine.match(/\^(mi-cue-\d+)/)?.[1];
    const clock = this.sourceLine.match(/(?:\[|\*\*)(\d{1,2}:\d{2}(?::\d{2})?)(?:\]|\*\*)/)?.[1];
    const timestamp = new Date().toLocaleString("zh-CN", { hour12: false });
    const lines = [
      `### ${timestamp}${clock ? ` · ${clock}` : ""}`,
      ""
    ];
    if (blockId) lines.push(`[回到逐字稿](#^${blockId})`, "");
    if (this.quote.trim()) {
      lines.push("> [!quote] 原文", ...this.quote.trim().split("\n").map((line) => `> ${line}`), "");
    }
    lines.push("> [!note] 我的心得", ...this.thought.trim().split("\n").map((line) => `> ${line}`));
    const current = await this.app.vault.read(this.file);
    await this.app.vault.modify(this.file, appendAnnotation(current, lines.join("\n")));
    new Notice("批注已保存到“我的批注与心得”。", 4000);
    this.close();
  }
}

export function openAnnotationForActiveNote(plugin: MediaInboxPlugin): void {
  const view = plugin.app.workspace.getActiveViewOfType(MarkdownView);
  if (!view?.file) {
    new Notice("请先打开一篇媒体笔记。", 4000);
    return;
  }
  const frontmatter = plugin.app.metadataCache.getFileCache(view.file)?.frontmatter;
  if (frontmatter?.type !== "media" && !frontmatter?.source_id) {
    new Notice("当前文件不是 Media Inbox 笔记。", 4000);
    return;
  }
  const editor = view.editor;
  const selected = editor.getSelection();
  const line = editor.getLine(editor.getCursor().line);
  new AddAnnotationModal(plugin, view.file, selected, line).open();
}
