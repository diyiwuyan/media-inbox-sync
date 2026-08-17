# Contributing

Issues and pull requests are welcome. Please keep changes local-first, avoid bypassing platform access controls, and preserve user-authored Markdown during sync.

```bash
npm install
npm run check
```

For a new provider, implement `MediaProvider`, add it to `src/providers/index.ts`, and include tests with sanitized fixtures.
