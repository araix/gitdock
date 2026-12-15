<p align="center">
  <img src="assets/icon-256.png" alt="GitDock app icon" width="96" height="96" />
</p>

<h1 align="center">GitDock</h1>

<p align="center">
  A compact, keyboard-first desktop Git client built with Electron, React, Vite, and Tailwind CSS.
</p>

<p align="center">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-41-47848F?logo=electron&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=111" />
  <img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-blue.svg" />
</p>

---

## Download & Install

Grab the latest installer for your operating system from the [GitHub Releases](https://github.com/araix/gitdock/releases/latest) page:

| Platform | File | Install |
| :--- | :--- | :--- |
| **macOS (Apple Silicon)** | `GitDock-darwin-arm64-*.zip` | Unzip and drag **GitDock.app** into **Applications** |
| **Windows (x64)** | `GitDock-*Setup.exe` | Run the installer |
| **Linux (Debian / Ubuntu)** | `gitdock_*_amd64.deb` | `sudo dpkg -i gitdock_*_amd64.deb` |
| **Linux (Fedora / RHEL)** | `gitdock-*.x86_64.rpm` | `sudo rpm -i gitdock-*.x86_64.rpm` |

> **Unsigned builds:** Until code signing certificates are configured, macOS Gatekeeper may block the first launch — right-click **GitDock.app** → **Open** (or run `xattr -cr /Applications/GitDock.app`). On Windows SmartScreen, click **More info → Run anyway**.

---

## Features

- **Multi-Repository Workspace** — Collapsible sidebar with instant filtering, dirty-file counters, rename/reveal/assign-account actions, missing-folder detection, and system tray integration.
- **Split Changes & Live Diff Viewer** — Stage, unstage, discard, or inspect staged, unstaged, and untracked files (up to 120 KB preview) side-by-side with a pure-React unified diff renderer (line numbers, `+`/`-` totals, line wrap, copy diff).
- **`.gitignore` Rule Manager** — Mark individual files, file types (`*.ext`, `*.min.js`, `**/.env`), parent folders (`logs/`), or custom patterns via right-click menu, hover buttons, diff toolbar, or Command Palette. Supports optional `git rm --cached` untracking (keeps files on disk) and managing/removing existing rules.
- **Commits, Branches & History** — Commit composer with summary character counter, optional description, **Amend**, and collapsible unpushed list; filterable local/remote branch management with tracking checkout and safe/force delete; searchable commit history with full patch inspection.
- **GitHub, GitLab & Bitbucket Integration** — View and filter Issues and Pull/Merge Requests (`Open` / `Closed` / `All`), create new Issues and PRs/MRs, switch between multiple accounts per platform, and open items in your browser. Self-hosted base URLs are supported across platforms.
- **Command Palette & IDE Status Bar** — Fuzzy search over Git commands, view switches, `.gitignore`, settings, theme, and recent repositories.
- **Configurable Settings & About** — Dark/light themes, background poll interval, auto-fetch on open, `--prune` on fetch, default diff line wrap, discard confirmation toggle, macOS menu bar title toggle, default base branch, and copyable runtime diagnostics.

## Security & Reliability

- **Keychain-only credentials** — Personal access tokens are stored exclusively in the OS keychain via [`keytar`](https://github.com/atom/node-keytar) and never written into `.git/config` or plain JSON files.
- **Transient HTTPS auth** — During `fetch`, `pull`, and `push`, credentials are injected strictly into the child `git` process environment (`GIT_CONFIG_COUNT` + `http.<origin>/.extraheader`) with a 60-second timeout and `GIT_TERMINAL_PROMPT=0`.
- **Electron hardening** — `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, production CSP (`connect-src 'none'`), navigation/window-open guards, and DevTools disabled in packaged builds.
- **Safe Git & filesystem guards** — Mutating Git operations are serialized via a lock queue to prevent `.git/index.lock` races. Folder renames, branch names, commit hashes, remote URLs, `.gitignore` rules, and external URLs are strictly validated, and error messages scrub accidental token strings.
- **Crash recovery** — React `ErrorBoundary`, non-blocking copyable error toasts, and native `<dialog>` confirmations.

## Keyboard Shortcuts

| Shortcut (macOS / Win·Linux) | Action |
| :--- | :--- |
| `⌘K` / `Ctrl+K` | Open Command Palette |
| `⌘B` / `Ctrl+B` | Toggle Sidebar |
| `⌘,` / `Ctrl+,` | Open Settings & About |
| `⌘1` – `⌘4` / `Ctrl+1` – `Ctrl+4` | Switch Repository Tabs (Changes, Branches, History, Platform) |
| `⌘↵` / `Ctrl+↵` | Commit Staged Changes |

## Getting Started

### Prerequisites

- **Node.js** 20+
- **pnpm** (`corepack enable` or install globally)
- **Git** installed and available on `PATH`

### Install & Run

```bash
pnpm install
pnpm start
```

### Build & Package

```bash
# Build main, preload, and renderer bundles
pnpm build

# Package app binary for the current OS
pnpm package

# Create platform installers (ZIP, Squirrel Setup.exe, DEB, RPM)
pnpm make
```

See [RELEASING.md](RELEASING.md) for the complete guide to publishing on GitHub and shipping cross-platform installers automatically.

## Project Structure

```text
├── assets/
│   ├── icon.svg             # Source vector app icon
│   ├── logo.svg             # Compact vector logo mark
│   ├── icon.png             # 1024×1024 PNG icon
│   ├── icon-256.png         # 256×256 PNG preview
│   ├── icon.icns            # macOS icon bundle
│   └── icon.ico             # Windows multi-size icon
├── src/
│   ├── index.css            # Design tokens, dark/light themes, scrollbar & dialog rules
│   ├── main/
│   │   ├── index.js         # Electron lifecycle, window bounds, CSP, tray
│   │   ├── ipc.js           # Safe IPC handlers & settings/app info endpoints
│   │   ├── git.js           # Serialized Git engine, .gitignore ops, transient auth
│   │   ├── accounts.js      # Keychain-backed account & token validation
│   │   ├── store.js         # electron-store config & default settings
│   │   ├── github.js        # GitHub REST API wrapper (@octokit/rest)
│   │   ├── gitlab.js        # GitLab REST API wrapper (@gitbeaker/rest)
│   │   ├── bitbucket.js     # Bitbucket Cloud API v2 wrapper
│   │   └── utils.js         # URL/path/branch/.gitignore validation & error scrubbing
│   ├── preload/
│   │   └── index.cjs        # Narrowly scoped contextBridge API
│   └── renderer/
│       ├── App.jsx          # Shell layout, global shortcuts, status bar
│       ├── store/repoStore.js
│       ├── hooks/           # useGit, useStore
│       ├── utils/helpers.js # Unified diff parser, ignore rules, path/URL helpers
│       └── components/      # Sidebar, RepoPanel, CommitBox, DiffViewer, IgnoreModal,
│                            # BranchSwitcher, LogViewer, PlatformPanel, AccountsModal,
│                            # AssignAccountModal, SettingsAboutModal, CommandPalette,
│                            # ConfirmDialog, ToastContainer, ErrorBoundary, Logo, Icons
├── forge.config.cjs         # Electron Forge packaging, icons & fuses
└── package.json
```

## Configuration Data

Preferences, recent repository list, window bounds, and non-secret account metadata are stored via `electron-store` in `gitdock.json` inside the OS app-data directory. You can open it directly from **Settings → About → Config Folder**.

Access tokens are stored separately in your operating system's credential manager (`Keychain` on macOS, `Credential Manager` on Windows, `Secret Service` on Linux) under service name `GitDock`.

## Notes

- Clicking **Open Folder** on a directory without `.git` initializes a new Git repository automatically.
- GitDock supports both HTTPS remotes (with keychain-injected account tokens) and SSH remotes (via your system `ssh-agent`).

## Contributing & Security

- Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
- To report a security issue privately, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) — © Araix Rand
