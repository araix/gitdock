import simpleGit from 'simple-git';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import {
  stripUrlCredentials,
  getUrlOrigin,
  formatGitAuthHeader,
  validateBranchName,
  isPathInsideDir,
  isValidCommitHash,
  isValidRemoteUrl,
  normalizeIgnorePattern,
  mergeGitignoreLines,
  removeGitignoreLine,
  friendlyGitError,
} from './utils.js';

const execFileAsync = promisify(execFile);
const REMOTE_TIMEOUT_MS = 60_000;

const MAX_PREVIEW_BYTES = 120 * 1024; // 120 KB cap for untracked file preview

/**
 * Synthesize a minimal unified diff string for an untracked text file.
 */
function buildUntrackedDiff(filePath, repoPath) {
  const fullPath = path.resolve(repoPath, filePath);
  if (!isPathInsideDir(fullPath, repoPath)) {
    throw new Error('File path is outside the repository');
  }
  if (!fs.existsSync(fullPath)) {
    return '';
  }
  const stat = fs.statSync(fullPath);
  if (stat.isDirectory()) {
    return `diff --git a/${filePath} b/${filePath}\nnew file mode 040000\n--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +1,1 @@\n+[Directory — untracked contents]`;
  }
  if (stat.size > MAX_PREVIEW_BYTES) {
    const fd = fs.openSync(fullPath, 'r');
    const buf = Buffer.alloc(MAX_PREVIEW_BYTES);
    const bytesRead = fs.readSync(fd, buf, 0, MAX_PREVIEW_BYTES, 0);
    fs.closeSync(fd);
    const slice = buf.subarray(0, bytesRead);
    if (slice.includes(0)) {
      return `Binary file ${filePath} (${Math.round(stat.size / 1024)} KB)`;
    }
    const lines = slice.toString('utf8').split(/\r?\n/);
    const body = lines.map((l) => `+${l}`).join('\n');
    return `diff --git a/${filePath} b/${filePath}\nnew file mode 100644\n--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +1,${lines.length} @@\n${body}\n\\ Preview truncated at 120 KB (${Math.round(stat.size / 1024)} KB total)`;
  }

  const buf = fs.readFileSync(fullPath);
  if (buf.includes(0)) {
    return `Binary file ${filePath} (${Math.round(stat.size / 1024) || 1} KB)`;
  }
  const text = buf.toString('utf8');
  if (text.length === 0) {
    return `diff --git a/${filePath} b/${filePath}\nnew file mode 100644\n--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +0,0 @@`;
  }
  const lines = text.replace(/\r?\n$/, '').split(/\r?\n/);
  const body = lines.map((l) => `+${l}`).join('\n');
  return `diff --git a/${filePath} b/${filePath}\nnew file mode 100644\n--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +1,${lines.length} @@\n${body}`;
}

class GitManager {
  constructor() {
    this.currentRepo = null;
    this.authResolver = null;
    this.opQueue = Promise.resolve();
  }

  /**
   * Inject callback (repoPath) => Promise<{ platform, username, token } | null>
   * so HTTPS credentials come transiently from OS keychain and never touch .git/config.
   */
  setAuthResolver(fn) {
    this.authResolver = fn;
  }

  /**
   * Serialize mutating Git commands to prevent .git/index.lock races.
   */
  withLock(fn) {
    const run = this.opQueue.then(fn, fn);
    this.opQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  setCurrentRepo(repoPath) {
    if (!repoPath || typeof repoPath !== 'string') {
      throw new Error('Invalid repository path');
    }
    if (!fs.existsSync(repoPath)) {
      throw new Error(`Folder does not exist: ${repoPath}`);
    }
    const stat = fs.statSync(repoPath);
    if (!stat.isDirectory()) {
      throw new Error('Selected path is not a directory');
    }
    this.currentRepo = repoPath;
  }

  clearCurrentRepo() {
    this.currentRepo = null;
  }

  async init(repoPath) {
    const git = simpleGit({ baseDir: repoPath });
    await git.init();
    this.currentRepo = repoPath;
    return true;
  }

  getGit(repoPath = this.currentRepo) {
    if (!repoPath) {
      throw new Error('No repository selected');
    }
    if (!fs.existsSync(repoPath)) {
      throw new Error(`Repository folder not found: ${repoPath}`);
    }
    return simpleGit({
      baseDir: repoPath,
      maxConcurrentProcesses: 4,
      trimmed: false,
    }).env('GIT_TERMINAL_PROMPT', '0');
  }

  /**
   * Execute remote git commands (fetch/pull/push) via execFile with shell: false.
   * Injects keychain-backed HTTPS Authorization header strictly via child env
   * (never written to .git/config or argv) and enforces a network timeout.
   */
  async runRemoteGit(args, repoPath = this.currentRepo) {
    if (!repoPath) throw new Error('No repository selected');
    if (!fs.existsSync(repoPath)) throw new Error(`Repository folder not found: ${repoPath}`);

    const env = {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
    };

    const originUrl = await this.getRemoteOrigin(repoPath);
    const origin = getUrlOrigin(originUrl);

    if (origin && this.authResolver) {
      const auth = await this.authResolver(repoPath).catch(() => null);
      if (auth && auth.token) {
        env.GIT_CONFIG_COUNT = '1';
        env.GIT_CONFIG_KEY_0 = `http.${origin}/.extraheader`;
        env.GIT_CONFIG_VALUE_0 = formatGitAuthHeader(auth.platform, auth.username, auth.token);
      }
    }

    try {
      await execFileAsync('git', args, {
        cwd: repoPath,
        env,
        timeout: REMOTE_TIMEOUT_MS,
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true,
      });
    } catch (err) {
      if (err?.killed || err?.signal === 'SIGTERM') {
        throw new Error('Git remote operation timed out after 60 seconds.');
      }
      const stderr = err?.stderr || err?.message || String(err);
      throw new Error(stderr);
    }
  }

  async hasCommits(git) {
    try {
      await git.revparse(['--verify', 'HEAD']);
      return true;
    } catch {
      return false;
    }
  }

  async getSymbolicBranch(git) {
    try {
      const ref = await git.raw(['symbolic-ref', '--short', 'HEAD']);
      return ref.trim() || null;
    } catch {
      return null;
    }
  }

  async status() {
    try {
      const git = this.getGit();
      const [status, hasHead] = await Promise.all([git.status(), this.hasCommits(git)]);

      const staged = [];
      const unstaged = [];
      const seenStaged = new Set();
      const seenUnstaged = new Set();

      const conflictedSet = new Set(status.conflicted || []);

      for (const file of status.files || []) {
        const filePath = file.path;
        const idx = file.index;
        const wd = file.working_dir;

        if (conflictedSet.has(filePath)) {
          if (!seenUnstaged.has(filePath)) {
            seenUnstaged.add(filePath);
            unstaged.push({ path: filePath, status: 'C' });
          }
          continue;
        }

        if (idx === '?' && wd === '?') {
          if (!seenUnstaged.has(filePath)) {
            seenUnstaged.add(filePath);
            unstaged.push({ path: filePath, status: 'U' });
          }
          continue;
        }

        if (idx && idx !== ' ' && idx !== '?') {
          if (!seenStaged.has(filePath)) {
            seenStaged.add(filePath);
            staged.push({
              path: filePath,
              status: idx,
              from: file.from || undefined,
            });
          }
        }

        if (wd && wd !== ' ' && wd !== '?') {
          if (!seenUnstaged.has(filePath)) {
            seenUnstaged.add(filePath);
            unstaged.push({ path: filePath, status: wd });
          }
        }
      }

      let current = status.current;
      if (!current && !hasHead) {
        current = await this.getSymbolicBranch(git);
      }

      const detached = Boolean(hasHead && status.detached);

      return {
        staged,
        unstaged,
        untracked: status.not_added || [],
        conflicted: status.conflicted || [],
        ahead: status.ahead || 0,
        behind: status.behind || 0,
        current: current || null,
        tracking: status.tracking || null,
        detached,
        hasCommits: hasHead,
        isClean: staged.length === 0 && unstaged.length === 0 && (status.conflicted || []).length === 0,
      };
    } catch (err) {
      throw new Error(friendlyGitError(err));
    }
  }

  async stage(files) {
    return this.withLock(async () => {
      try {
        const git = this.getGit();
        if (files === '.' || files === 'all') {
          await git.add(['-A']);
        } else if (Array.isArray(files) && files.length > 0) {
          await git.add(['--', ...files]);
        }
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async unstage(files) {
    return this.withLock(async () => {
      try {
        const git = this.getGit();
        const hasHead = await this.hasCommits(git);
        const list = files === '.' || files === 'all' ? null : (Array.isArray(files) ? files : [files]);

        if (!hasHead) {
          // On unborn branch there is no HEAD to reset against
          if (!list) {
            await git.raw(['rm', '-r', '--cached', '--quiet', '--', '.']);
          } else if (list.length > 0) {
            await git.raw(['rm', '--cached', '--quiet', '--', ...list]);
          }
        } else if (!list) {
          await git.reset(['HEAD']);
        } else if (list.length > 0) {
          await git.reset(['HEAD', '--', ...list]);
        }
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async discard(files) {
    return this.withLock(async () => {
      try {
        const repoPath = this.currentRepo;
        const git = this.getGit();
        if (!Array.isArray(files) || files.length === 0) return true;

        const trackedToRestore = [];
        const status = await git.status();
        const untrackedSet = new Set(status.not_added || []);

        for (const file of files) {
          const filePath = typeof file === 'string' ? file : file?.path;
          const isUntracked = (typeof file === 'object' && file?.status === 'U') || untrackedSet.has(filePath);
          if (!filePath) continue;

          if (isUntracked) {
            const fullPath = path.resolve(repoPath, filePath);
            if (!isPathInsideDir(fullPath, repoPath)) {
              throw new Error(`Refusing to remove path outside repository: ${filePath}`);
            }
            if (fs.existsSync(fullPath)) {
              fs.rmSync(fullPath, { recursive: true, force: true });
            }
          } else {
            trackedToRestore.push(filePath);
          }
        }

        if (trackedToRestore.length > 0) {
          await git.checkout(['--', ...trackedToRestore]);
        }
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async commit(message, { amend = false } = {}) {
    return this.withLock(async () => {
      try {
        const trimmed = (message || '').trim();
        if (!trimmed) {
          throw new Error('Commit message cannot be empty');
        }
        const git = this.getGit();
        await git.commit(trimmed, undefined, amend ? { '--amend': null } : undefined);
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async pull() {
    return this.withLock(async () => {
      try {
        const git = this.getGit();
        const status = await git.status();
        if (status.detached) {
          throw new Error('Cannot pull while on a detached HEAD. Switch to a branch first.');
        }
        if (!status.tracking) {
          if (!status.current) {
            throw new Error('No active branch to pull into.');
          }
          await this.runRemoteGit(['pull', 'origin', status.current]);
        } else {
          await this.runRemoteGit(['pull']);
        }
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async push({ setUpstream = false } = {}) {
    return this.withLock(async () => {
      try {
        const git = this.getGit();
        const status = await git.status();
        if (status.detached) {
          throw new Error('Cannot push while on a detached HEAD. Switch to a branch first.');
        }
        const hasHead = await this.hasCommits(git);
        if (!hasHead) {
          throw new Error('No commits to push yet.');
        }
        if (!status.tracking || setUpstream) {
          if (!status.current) {
            throw new Error('No active branch to push.');
          }
          await this.runRemoteGit(['push', '-u', 'origin', status.current]);
        } else {
          await this.runRemoteGit(['push']);
        }
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async fetch({ prune = true } = {}) {
    return this.withLock(async () => {
      try {
        const args = prune ? ['fetch', '--prune'] : ['fetch'];
        await this.runRemoteGit(args);
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async branches() {
    try {
      const git = this.getGit();
      const [summary, hasHead] = await Promise.all([git.branch(['-a']), this.hasCommits(git)]);

      const local = [];
      const remote = [];
      let current = summary.current || null;

      for (const name of summary.all || []) {
        if (name.startsWith('remotes/')) {
          const clean = name.replace(/^remotes\//, '');
          // Skip symbolic HEAD pointer like origin/HEAD
          if (clean.endsWith('/HEAD') || clean.includes(' -> ')) continue;
          remote.push(clean);
        } else {
          local.push(name);
        }
      }

      if (!current && !hasHead) {
        current = await this.getSymbolicBranch(git);
      }

      if (current && !local.includes(current) && !hasHead) {
        local.unshift(current);
      }

      return {
        local,
        remote,
        current,
        detached: Boolean(hasHead && summary.detached),
        hasCommits: hasHead,
      };
    } catch (err) {
      throw new Error(friendlyGitError(err));
    }
  }

  async checkout(branch) {
    return this.withLock(async () => {
      try {
        if (!branch || typeof branch !== 'string' || branch.startsWith('-')) {
          throw new Error('Invalid branch name');
        }
        const git = this.getGit();
        const branchSummary = await git.branchLocal();

        // If checking out a remote branch like origin/feature, create/switch tracking local branch
        if (branch.includes('/')) {
          const remotes = await git.getRemotes();
          const remoteNames = new Set(remotes.map((r) => r.name));
          const [possibleRemote, ...rest] = branch.split('/');
          const localName = rest.join('/');
          if (remoteNames.has(possibleRemote) && localName) {
            if (branchSummary.all.includes(localName)) {
              await git.checkout(localName);
            } else {
              await git.checkout(['--track', branch]);
            }
            return true;
          }
        }

        await git.checkout(branch);
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async createBranch(name) {
    return this.withLock(async () => {
      try {
        const check = validateBranchName(name);
        if (!check.valid) throw new Error(check.error);
        const git = this.getGit();
        const hasHead = await this.hasCommits(git);
        if (!hasHead) {
          await git.checkout(['-b', check.value]);
        } else {
          await git.checkoutBranch(check.value, 'HEAD');
        }
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async deleteBranch(name, force = false) {
    return this.withLock(async () => {
      try {
        if (!name || typeof name !== 'string' || name.startsWith('-')) {
          throw new Error('Invalid branch name');
        }
        const git = this.getGit();
        const current = await this.getSymbolicBranch(git);
        if (current === name) {
          throw new Error('Cannot delete the currently checked out branch');
        }
        await git.deleteLocalBranch(name, Boolean(force));
        return true;
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async log(limit = 50) {
    try {
      const git = this.getGit();
      const hasHead = await this.hasCommits(git);
      if (!hasHead) return [];
      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
      const logResult = await git.log({ maxCount: safeLimit });
      return (logResult.all || []).map((c) => ({
        hash: c.hash,
        shortHash: c.hash ? c.hash.slice(0, 7) : '',
        message: c.message || '',
        body: c.body || '',
        author: c.author_name || 'Unknown',
        email: c.author_email || '',
        date: c.date || '',
        refs: c.refs || '',
      }));
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('does not have any commits yet')) return [];
      throw new Error(friendlyGitError(err));
    }
  }

  async showCommit(hash) {
    try {
      if (!isValidCommitHash(hash)) {
        throw new Error('Invalid commit hash');
      }
      const git = this.getGit();
      const raw = await git.raw([
        'show',
        '--no-color',
        '--stat',
        '--patch',
        '--format=%H%n%an%n%ae%n%aI%n%s%n%b%n---GITDOCK-BODY-END---',
        hash,
      ]);
      const marker = '---GITDOCK-BODY-END---';
      const markerIdx = raw.indexOf(marker);
      if (markerIdx === -1) {
        return { hash, diff: raw, files: [] };
      }
      const headerLines = raw.slice(0, markerIdx).split('\n');
      const rest = raw.slice(markerIdx + marker.length).trimStart();
      const diffStart = rest.indexOf('diff --git ');
      const statPart = diffStart >= 0 ? rest.slice(0, diffStart) : rest;
      const diffPart = diffStart >= 0 ? rest.slice(diffStart) : '';

      const files = statPart
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.includes('|'))
        .map((l) => l.split('|')[0].trim());

      return {
        hash: headerLines[0] || hash,
        author: headerLines[1] || 'Unknown',
        email: headerLines[2] || '',
        date: headerLines[3] || '',
        message: headerLines[4] || '',
        body: headerLines.slice(5).join('\n').trim(),
        files,
        diff: diffPart,
      };
    } catch (err) {
      throw new Error(friendlyGitError(err));
    }
  }

  async diff(file, options = {}) {
    try {
      const repoPath = this.currentRepo;
      const git = this.getGit();
      const { staged = false, untracked = false } = options || {};

      if (!file) {
        const args = staged ? ['--cached', '--no-color'] : ['--no-color'];
        return await git.diff(args);
      }

      if (untracked) {
        return buildUntrackedDiff(file, repoPath);
      }

      if (staged) {
        return await git.diff(['--cached', '--no-color', '--', file]);
      }
      return await git.diff(['--no-color', '--', file]);
    } catch (err) {
      throw new Error(friendlyGitError(err));
    }
  }

  async getRemoteOrigin(repoPath = this.currentRepo) {
    try {
      if (!repoPath || !fs.existsSync(repoPath)) return null;
      const git = this.getGit(repoPath);
      const remotes = await git.getRemotes(true);
      const origin = remotes.find((r) => r.name === 'origin') || remotes[0];
      if (!origin) return null;
      const rawUrl = origin.refs?.fetch || origin.refs?.push || null;
      return stripUrlCredentials(rawUrl);
    } catch {
      return null;
    }
  }

  async readGitignore() {
    if (!this.currentRepo || !fs.existsSync(this.currentRepo)) {
      throw new Error('No repository selected');
    }
    const ignorePath = path.join(this.currentRepo, '.gitignore');
    if (!fs.existsSync(ignorePath)) {
      return { exists: false, content: '', patterns: [] };
    }
    const content = fs.readFileSync(ignorePath, 'utf8');
    const patterns = content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));
    return { exists: true, content, patterns };
  }

  async addToGitignore(patterns, { untrackPaths = [] } = {}) {
    return this.withLock(async () => {
      try {
        if (!this.currentRepo || !fs.existsSync(this.currentRepo)) {
          throw new Error('No repository selected');
        }
        if (!Array.isArray(patterns) || patterns.length === 0) {
          throw new Error('Select at least one pattern to ignore');
        }

        const ignorePath = path.join(this.currentRepo, '.gitignore');
        if (!isPathInsideDir(ignorePath, this.currentRepo)) {
          throw new Error('Invalid .gitignore path');
        }

        const existingContent = fs.existsSync(ignorePath)
          ? fs.readFileSync(ignorePath, 'utf8')
          : '';
        const merged = mergeGitignoreLines(existingContent, patterns);

        if (merged.added.length > 0) {
          // Atomic write via sibling temp file so .gitignore is never left truncated
          const tmpPath = path.join(this.currentRepo, `.gitignore.tmp-${process.pid}-${Date.now()}`);
          fs.writeFileSync(tmpPath, merged.content, 'utf8');
          fs.renameSync(tmpPath, ignorePath);
        }

        let untracked = 0;
        if (Array.isArray(untrackPaths) && untrackPaths.length > 0) {
          const safePaths = [];
          for (const raw of untrackPaths) {
            if (typeof raw !== 'string' || !raw.trim() || raw.startsWith('-')) continue;
            const resolved = path.resolve(this.currentRepo, raw);
            if (!isPathInsideDir(resolved, this.currentRepo)) continue;
            safePaths.push(raw);
          }
          if (safePaths.length > 0) {
            const git = this.getGit();
            await git.raw(['rm', '-r', '--cached', '--ignore-unmatch', '--quiet', '--', ...safePaths]);
            untracked = safePaths.length;
          }
        }

        const updatedPatterns = merged.content
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => line && !line.startsWith('#'));

        return {
          added: merged.added,
          skipped: merged.skipped,
          untracked,
          patterns: updatedPatterns,
        };
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async removeFromGitignore(rawPattern) {
    return this.withLock(async () => {
      try {
        if (!this.currentRepo || !fs.existsSync(this.currentRepo)) {
          throw new Error('No repository selected');
        }
        const check = normalizeIgnorePattern(rawPattern);
        if (!check.valid) throw new Error(check.error);

        const ignorePath = path.join(this.currentRepo, '.gitignore');
        if (!fs.existsSync(ignorePath)) {
          return { removed: false, patterns: [] };
        }
        const existing = fs.readFileSync(ignorePath, 'utf8');
        const next = removeGitignoreLine(existing, check.value);

        if (next.removed) {
          const tmpPath = path.join(this.currentRepo, `.gitignore.tmp-${process.pid}-${Date.now()}`);
          fs.writeFileSync(tmpPath, next.content, 'utf8');
          fs.renameSync(tmpPath, ignorePath);
        }

        const patterns = next.content
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => line && !line.startsWith('#'));

        return { removed: next.removed, patterns };
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }

  async setupProjectAccount(repoPath, account, remoteUrl) {
    return this.withLock(async () => {
      try {
        if (!repoPath || !fs.existsSync(repoPath)) {
          throw new Error('Project folder not found on disk');
        }
        if (!account || !account.id) {
          throw new Error('Invalid account');
        }
        const cleanedUrl = stripUrlCredentials(remoteUrl);
        if (!isValidRemoteUrl(cleanedUrl)) {
          throw new Error('Invalid remote URL. Use https:// or git@host:owner/repo.git format.');
        }

        const git = this.getGit(repoPath);
        const authorName = (account.displayName || account.username || '').trim();
        const emailHost = account.platform === 'custom'
          ? (() => {
              try {
                return new URL(account.baseUrl).hostname;
              } catch {
                return 'users.noreply.local';
              }
            })()
          : `users.noreply.${account.platform}.com`;
        const authorEmail = account.email || `${account.username}@${emailHost}`;

        await git.addConfig('user.name', authorName);
        await git.addConfig('user.email', authorEmail);

        // Store ONLY the clean URL — never persist PAT tokens into .git/config!
        const remotes = await git.getRemotes();
        if (remotes.find((r) => r.name === 'origin')) {
          await git.remote(['set-url', 'origin', cleanedUrl]);
        } else {
          await git.addRemote('origin', cleanedUrl);
        }

        return { cleanRemoteUrl: cleanedUrl };
      } catch (err) {
        throw new Error(friendlyGitError(err));
      }
    });
  }
}

const gitManager = new GitManager();

export default gitManager;
