# Changelog

## 0.3.0 — Transcript and library upgrade

- Changed storage to `platform / podcast-or-creator / title.md` and removed source IDs from filenames.
- Added automatic migration for existing Media Inbox notes while preserving source identity in YAML.
- Added optional Deepgram transcription when a platform does not provide subtitles.
- Added stable transcript block anchors and a command for turning selected transcript text into annotations.
- Added a protected “我的批注与心得” section that survives re-imports and metadata refreshes.
- Added a manual “organize library” action and clearer transcription/privacy settings.
- Added GitHub release automation for installable Obsidian updates.

## 0.2.0 — Product experience upgrade

- Added a first-run onboarding flow focused on the primary user job.
- Added a dedicated Media Inbox Obsidian view with recent imports and connection health.
- Rebuilt single-link import with instant platform recognition and progressive disclosure.
- Added visible import stages: recognize, read, enhance, write.
- AI failures no longer discard otherwise valid imports.
- Added success details showing exactly what was captured.
- Added plain-language error states, remedies, and optional technical details.
- Added recent import history, re-import, and open-note actions.
- Reorganized settings around storage, AI enhancement, platform connections, and privacy.
- Added backward-compatible migration from the 0.1 flat settings format.
- Added Bilibili `b23.tv` short-link resolution.
- Expanded tests for UX helpers and short links.

## 0.1.0 — Initial MVP

- Xiaoyuzhou, Bilibili, YouTube, and generic web URL import.
- Bilibili captions and Xiaoyuzhou official transcript support when credentials are available.
- OpenAI-compatible knowledge cards.
- Local Markdown and YAML frontmatter output.
