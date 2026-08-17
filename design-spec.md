# Media Inbox Sync · UX redesign spec

## Product and audience

Media Inbox Sync is an Obsidian desktop plugin for Chinese users who listen to podcasts or watch long-form video and want useful knowledge notes without understanding APIs, cookies, subtitle formats, frontmatter, or Obsidian plugin internals. The typical user is a creator, researcher, student, knowledge worker, or heavy podcast/video consumer. They can paste a link, but many will not know what `SESSDATA`, an access token, or an OpenAI-compatible endpoint means.

## Primary job

The product should make a first-time user feel: “Paste a link, confirm what will happen, and get a clean note.” Advanced credentials and automation should be optional improvements, not prerequisites or blockers.

## Required user journey

1. First launch explains the product in one sentence and offers a primary action: import a link.
2. The import surface recognizes the platform immediately after paste and explains available capabilities: metadata, official subtitles, AI summary, or manual transcript fallback.
3. Advanced options stay collapsed until needed.
4. Import shows real staged progress: recognizing link, reading source, reading transcript, generating summary, writing note.
5. Success shows the created note, what was captured, and a clear “open note” action.
6. Failure is recoverable: plain-language diagnosis plus one primary remedy, without exposing raw HTTP/API errors by default.
7. Settings are organized by outcome: storage, AI enhancement, platform connections, privacy—not as a flat credential form.
8. Returning users can see recent imports and connection health from a lightweight hub.

## Core screens/components

- Welcome/onboarding state.
- Import modal or import workspace.
- Platform recognition card.
- Progressive import stepper.
- Success/result state.
- Settings with connection status.
- Recent import history.
- Optional batch import entry point.

## Content and copy

- Product name: Media Inbox Sync.
- Chinese UI first; keep platform product names in their official spelling.
- Use plain language. Replace “x-jike-access-token” in primary UI with “连接小宇宙账号”; technical fields live behind “手动配置”.
- Replace “SESSDATA” in primary UI with “连接 B站账号”; show the credential name only in advanced help.
- Explain local-first behavior: “笔记保存在你的 Vault，本插件不建立云端内容库.”
- Avoid fake statistics, fake user quotes, and decorative data.

## Visual tone

Calm, capable, local-first, editorial. It should feel native beside Obsidian, but not like a raw Obsidian settings panel. Avoid purple AI gradients, emoji-as-icons, excessive rounded cards, and noisy dashboards. Use one accent color, clear typography, strong spacing, and a distinctive content-derived motif: an “inbox rail” that shows media moving from source → transcript → knowledge note.

## Output format for design directions

- Standalone interactive HTML prototype.
- Desktop viewport 1440×900.
- Each direction must implement the same import flow with real Chinese copy.
- Each direction should differ structurally, not merely by color.
- Store under `design-demos/`.

## Known constraints

- Production target is an Obsidian desktop plugin using native DOM APIs, not React.
- No official Media Inbox brand assets exist yet.
- The plugin must work with Obsidian light and dark themes through CSS variables.
- Sensitive credentials are currently stored in plugin data and must be framed honestly.
- Existing backend/provider code should remain usable; this redesign is primarily interaction, copy, state, and product structure.

## Design assumptions

- First-time usability matters more than maximum information density.
- Manual link import remains the primary P0 action; automated account history sync is P1.
- A hub view is valuable only if it helps import, connection health, or recent results; it must not become a decorative analytics dashboard.
