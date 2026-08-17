import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type MediaInboxPlugin from "./main";
import type { MediaInboxSettings } from "./types";
import { connectionStatus } from "./ui-helpers";

export const DEFAULT_SETTINGS: MediaInboxSettings = {
  outputFolder: "Media Inbox",
  addAiSummaryByDefault: false,
  aiEndpoint: "https://api.openai.com/v1",
  aiApiKey: "",
  aiModel: "gpt-4.1-mini",
  aiPrompt: "请把资料整理为 Markdown，依次输出：核心观点、章节大纲、可引用金句、值得继续追问的问题。金句必须来自原文，不能杜撰。",
  bilibiliSessData: "",
  xiaoyuzhouAccessToken: "",
  autoTranscribeByDefault: false,
  deepgramApiKey: "",
  deepgramModel: "nova-3",
  transcriptionLanguage: "zh"
};

export class MediaInboxSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: MediaInboxPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("media-inbox-settings");

    const hero = containerEl.createDiv({ cls: "media-inbox-settings-hero" });
    const heroCopy = hero.createDiv();
    heroCopy.createDiv({ cls: "media-inbox-eyebrow", text: "MEDIA INBOX SYNC" });
    heroCopy.createEl("h2", { text: "先能导入，再按需增强" });
    heroCopy.createEl("p", { text: "基础导入不需要任何账号或 AI 配置。下面的连接只用于增加字幕、官方逐字稿和知识卡。" });
    const importButton = hero.createEl("button", { text: "导入一条内容", cls: "mod-cta" });
    importButton.addEventListener("click", () => this.plugin.openImportModal());

    const statusGrid = containerEl.createDiv({ cls: "media-inbox-connection-grid" });
    for (const item of connectionStatus(this.plugin.settings)) {
      const card = statusGrid.createDiv({ cls: `media-inbox-connection-card is-${item.state}` });
      const top = card.createDiv();
      top.createEl("strong", { text: item.name });
      top.createSpan({ text: item.label });
      card.createEl("p", { text: item.detail });
    }

    this.section(containerEl, "存储", "决定笔记写到哪里；不会改变平台原始内容。 ");
    new Setting(containerEl)
      .setName("笔记目录")
      .setDesc("插件会自动建立“平台 → 播客 / UP主 / 频道 → 标题”的目录结构。")
      .addText((text) => text
        .setPlaceholder("Media Inbox")
        .setValue(this.plugin.settings.outputFolder)
        .onChange(async (value) => {
          this.plugin.settings.outputFolder = value.trim() || "Media Inbox";
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName("整理已有媒体笔记")
      .setDesc("去掉文件名中的来源编码，并迁移到新的二层分类；不会修改你的正文和批注。")
      .addButton((button) => button
        .setButtonText("立即整理")
        .onClick(() => void this.plugin.organizeLibrary(true)));

    this.section(containerEl, "逐字稿与云端转写（可选）", "平台字幕优先；没有字幕时，可把公开音频地址交给 Deepgram 生成带时间戳的逐字稿。 ");
    new Setting(containerEl)
      .setName("无字幕时默认自动转写")
      .setDesc(this.plugin.settings.deepgramApiKey.trim() ? "每次导入仍可单独关闭。长音频可能产生服务费用。" : "请先填写 Deepgram API Key。")
      .addToggle((toggle) => toggle
        .setValue(this.plugin.settings.autoTranscribeByDefault)
        .setDisabled(!this.plugin.settings.deepgramApiKey.trim())
        .onChange(async (value) => {
          this.plugin.settings.autoTranscribeByDefault = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName("Deepgram API Key")
      .setDesc("仅在你开启云端转写时使用。音频 URL 会发送给 Deepgram；Key 只保存在当前 Vault。")
      .addText((text) => {
        text.inputEl.type = "password";
        text.setPlaceholder("可留空").setValue(this.plugin.settings.deepgramApiKey).onChange(async (value) => {
          this.plugin.settings.deepgramApiKey = value.trim();
          if (!value.trim()) this.plugin.settings.autoTranscribeByDefault = false;
          await this.plugin.saveSettings();
        });
      });

    const transcriptionDetails = containerEl.createEl("details", { cls: "media-inbox-settings-details" });
    transcriptionDetails.createEl("summary", { text: "转写模型与语言" });
    new Setting(transcriptionDetails)
      .setName("模型")
      .addText((text) => text.setValue(this.plugin.settings.deepgramModel).onChange(async (value) => {
        this.plugin.settings.deepgramModel = value.trim() || "nova-3";
        await this.plugin.saveSettings();
      }));
    new Setting(transcriptionDetails)
      .setName("语言")
      .setDesc("中文填 zh，英文填 en。")
      .addText((text) => text.setValue(this.plugin.settings.transcriptionLanguage).onChange(async (value) => {
        this.plugin.settings.transcriptionLanguage = value.trim() || "zh";
        await this.plugin.saveSettings();
      }));

    this.section(containerEl, "AI 知识卡（可选）", "关闭时仍会保存元数据、Shownotes 和平台字幕。 ");
    new Setting(containerEl)
      .setName("导入时默认生成知识卡")
      .setDesc(this.plugin.settings.aiApiKey.trim() ? "每次导入仍可单独关闭。" : "请先填写 API Key；未连接时该选项不会影响导入。")
      .addToggle((toggle) => toggle
        .setValue(this.plugin.settings.addAiSummaryByDefault)
        .setDisabled(!this.plugin.settings.aiApiKey.trim())
        .onChange(async (value) => {
          this.plugin.settings.addAiSummaryByDefault = value;
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName("API 地址")
      .setDesc("支持 OpenAI 兼容接口，填写到 /v1 即可。")
      .addText((text) => text
        .setPlaceholder("https://api.openai.com/v1")
        .setValue(this.plugin.settings.aiEndpoint)
        .onChange(async (value) => {
          this.plugin.settings.aiEndpoint = value.trim();
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName("模型")
      .addText((text) => text
        .setPlaceholder("gpt-4.1-mini")
        .setValue(this.plugin.settings.aiModel)
        .onChange(async (value) => {
          this.plugin.settings.aiModel = value.trim();
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName("API Key")
      .setDesc("只保存在当前 Vault 的插件 data.json；不会发送给本项目作者。")
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("sk-…")
          .setValue(this.plugin.settings.aiApiKey)
          .onChange(async (value) => {
            this.plugin.settings.aiApiKey = value.trim();
            if (!value.trim()) this.plugin.settings.addAiSummaryByDefault = false;
            await this.plugin.saveSettings();
          });
      });

    const promptDetails = containerEl.createEl("details", { cls: "media-inbox-settings-details" });
    promptDetails.createEl("summary", { text: "自定义知识卡结构" });
    new Setting(promptDetails)
      .setName("提示词")
      .setDesc("适合有固定研究、学习或创作模板的用户。")
      .addTextArea((text) => text
        .setValue(this.plugin.settings.aiPrompt)
        .onChange(async (value) => {
          this.plugin.settings.aiPrompt = value;
          await this.plugin.saveSettings();
        }));

    this.section(containerEl, "平台连接（进阶）", "公开内容无需连接；只有部分字幕和官方逐字稿需要账号权限。 ");
    const biliDetails = containerEl.createEl("details", { cls: "media-inbox-settings-details" });
    biliDetails.createEl("summary", { text: this.plugin.settings.bilibiliSessData.trim() ? "B站 · 已连接字幕权限" : "B站 · 基础导入已可用" });
    biliDetails.createEl("p", { text: "当前版本暂时采用手动凭证方式。后续会改成更友好的账号连接流程。" });
    new Setting(biliDetails)
      .setName("SESSDATA")
      .setDesc("部分 CC 字幕需要。可填写纯值或完整 Cookie。")
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("可留空")
          .setValue(this.plugin.settings.bilibiliSessData)
          .onChange(async (value) => {
            this.plugin.settings.bilibiliSessData = value.trim();
            await this.plugin.saveSettings();
          });
      });

    const xyzDetails = containerEl.createEl("details", { cls: "media-inbox-settings-details" });
    xyzDetails.createEl("summary", { text: this.plugin.settings.xiaoyuzhouAccessToken.trim() ? "小宇宙 · 已连接逐字稿权限" : "小宇宙 · 基础导入已可用" });
    xyzDetails.createEl("p", { text: "未连接时仍可导入单集信息、完整 Shownotes 和公开音频。" });
    new Setting(xyzDetails)
      .setName("Access Token")
      .setDesc("官方逐字稿需要 x-jike-access-token。")
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("可留空")
          .setValue(this.plugin.settings.xiaoyuzhouAccessToken)
          .onChange(async (value) => {
            this.plugin.settings.xiaoyuzhouAccessToken = value.trim();
            await this.plugin.saveSettings();
          });
      });

    this.section(containerEl, "隐私与维护", "管理引导和本地快捷记录。 ");
    const privacy = containerEl.createDiv({ cls: "media-inbox-privacy-note" });
    privacy.createEl("strong", { text: "敏感配置当前未加密" });
    privacy.createEl("p", { text: "AI、Deepgram Key 和平台凭证会明文保存在当前 Vault 的插件 data.json。请勿提交到 Git 或分享给他人。" });

    new Setting(containerEl)
      .setName("入门引导")
      .setDesc("重新查看第一次使用时的三步说明。")
      .addButton((button) => button
        .setButtonText("重新打开")
        .onClick(() => {
          import("./onboarding-modal").then(({ OnboardingModal }) => new OnboardingModal(this.plugin).open());
        }));

    new Setting(containerEl)
      .setName("最近导入记录")
      .setDesc("只清除插件内的快捷入口，不删除任何 Markdown 笔记。")
      .addButton((button) => button
        .setButtonText("清空记录")
        .setWarning()
        .onClick(async () => {
          await this.plugin.clearRecentImports();
          new Notice("最近导入记录已清空，笔记没有被删除。", 4000);
        }));
  }

  private section(parent: HTMLElement, title: string, detail: string): void {
    const header = parent.createDiv({ cls: "media-inbox-settings-section" });
    header.createEl("h3", { text: title });
    header.createEl("p", { text: detail.trim() });
  }
}
