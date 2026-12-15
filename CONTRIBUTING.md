# Contributing to GitDock

Thanks for your interest in contributing to GitDock!

## Local Setup

### Prerequisites
- **Node.js** 20+
- **pnpm** (`corepack enable`)
- **Git** on `PATH`
- **Linux only:** `libsecret-1-dev` (required to compile `keytar`)

```bash
pnpm install
pnpm start
```

## Making Changes

1. Fork the repository and create a branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Keep changes focused, compact, and aligned with the existing architecture:
   - Main process (`src/main/`) — Git operations, OS keychain, IPC handlers, validation.
   - Preload (`src/preload/index.cjs`) — Narrowly scoped `contextBridge` API only.
   - Renderer (`src/renderer/`) — React components, Zustand store, pure JSX rendering (avoid `innerHTML`).
3. Never commit access tokens, signing certificates, or `.git/config` credentials.
4. Verify your changes build cleanly before opening a PR:
   ```bash
   pnpm build
   ```
5. Open a pull request describing what changed, why, and how you tested it.
