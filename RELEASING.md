# Publishing GitDock & Distributing Installers

This guide walks you through publishing GitDock as a public GitHub repository and letting users download and install it on **macOS**, **Windows**, and **Linux**.

---

## 1. Pre-Publish Checklist

Before pushing to a public repo, double-check:

1. **Verify metadata:** Confirm author (`Araix Rand <hi@araixrand.com>`) in `package.json` and links (`https://github.com/araix/gitdock`) in `README.md`.
2. **Optional — Add screenshots:** Put screenshots in `assets/` (e.g. `assets/screenshot.png`) and embed them in `README.md` so visitors immediately see the UI.
3. **Verify nothing private is staged:**
   ```bash
   git status
   ```
   Confirm `.env`, `node_modules/`, `out/`, `.vite/`, `dist/`, and any `*.key`/`*.p12`/`*.pem` files are **not** staged.

---

## 2. Create the Public GitHub Repository & Push

1. Go to <https://github.com/new> and create a **Public** repository named `gitdock` (leave **README**, **.gitignore**, and **License** unchecked since this repo already has them).
2. Commit and push your local project:
   ```bash
   git add .
   git commit -m "Initial public release of GitDock v1.0.0"
   git branch -M main
   git remote add origin https://github.com/araix/gitdock.git
   git push -u origin main
   ```
3. Check the **Actions** tab on GitHub — the **CI** workflow (`.github/workflows/ci.yml`) will automatically install dependencies and run `pnpm build`.

---

## 3. Publish Downloadable Installers Automatically (Recommended)

This repository includes `.github/workflows/release.yml`, which builds installers in parallel on GitHub's macOS, Windows, and Linux runners whenever you push a version tag:

- **macOS (Apple Silicon):** `GitDock-darwin-arm64-1.0.0.zip`
- **Windows (x64):** `GitDock-1.0.0 Setup.exe` (+ `.nupkg`)
- **Linux (x64):** `gitdock_1.0.0_amd64.deb` and `gitdock-1.0.0-1.x86_64.rpm`

### Create your first release (`v1.0.0`)

```bash
git tag v1.0.0
git push origin v1.0.0
```

1. Open **Actions → Release** on GitHub and wait for the 3 OS build jobs + `publish` job to complete (~5–10 min).
2. Open **Releases** on your GitHub repo page. You will see a **Draft Release** for `v1.0.0` with all installers attached and auto-generated release notes.
3. Click **Edit** on the draft, review the notes/files, and click **Publish release**.
4. Users can now download directly from:
   ```text
   https://github.com/araix/gitdock/releases/latest
   ```

> **Tip:** Enable GitHub Actions write permissions if `publish` fails with 403:
> **Settings → Actions → General → Workflow permissions → Read and write permissions → Save**.

---

## 4. Building Installers Locally (Optional)

You can also build an installer for the OS you are currently on:

```bash
# Outputs installers to out/make/
pnpm make
```

Then go to **Releases → Draft a new release**, pick tag `v1.0.0`, and drag-and-drop the files from `out/make/` manually.

> **Linux prerequisite:** Install `libsecret-1-dev`, `fakeroot`, `dpkg`, and `rpm` before running `pnpm make`.

---

## 5. How Users Install GitDock

- **macOS (Apple Silicon):** Download the `.zip`, double-click to extract, and move `GitDock.app` to `/Applications`.
  - First launch on unsigned builds: right-click `GitDock.app` → **Open** → **Open** (or run `xattr -cr /Applications/GitDock.app` in Terminal).
- **Windows:** Download `GitDock-*-Setup.exe` and run it.
  - First launch on unsigned builds: click **More info → Run anyway** on the SmartScreen prompt.
- **Linux (Ubuntu/Debian):** `sudo dpkg -i gitdock_*_amd64.deb`
- **Linux (Fedora/RHEL):** `sudo rpm -i gitdock-*.x86_64.rpm`

---

## 6. Eliminating OS Security Warnings (Optional Code Signing)

Without paid developer certificates, OSes show warnings on first launch. When you're ready to sign releases:

- **macOS:** Enroll in the Apple Developer Program (\$99/year), generate a **Developer ID Application** certificate, and configure `packagerConfig.osxSign` + `packagerConfig.osxNotarize` in `forge.config.cjs` using GitHub Secrets (`APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`, etc.).
- **Windows:** Obtain an OV/EV code-signing certificate (or Azure Trusted Signing) and configure signing options on `@electron-forge/maker-squirrel` via GitHub Secrets.

---

## 7. Shipping Future Updates

```bash
# Bump version (patch | minor | major), commit, and create matching vX.Y.Z tag
npm version patch
git push origin main --follow-tags
```

GitHub Actions will automatically build the new installers and create the next Draft Release.
