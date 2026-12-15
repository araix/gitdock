import { ipcMain, dialog, shell, app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import store, { DEFAULT_SETTINGS } from './store.js';
import gitManager from './git.js';
import AccountManager from './accounts.js';
import GitHubAPI from './github.js';
import GitLabAPI from './gitlab.js';
import BitbucketAPI from './bitbucket.js';
import {
  validateFolderName,
  isPathInsideDir,
  isSafeExternalUrl,
  sanitizeErrorMessage,
} from './utils.js';

const accountManager = new AccountManager(store);
const githubAPI = new GitHubAPI(accountManager);
const gitlabAPI = new GitLabAPI(accountManager);
const bitbucketAPI = new BitbucketAPI(accountManager);

// Inject keychain-backed auth resolver into GitManager so tokens stay out of .git/config
gitManager.setAuthResolver(async (repoPath) => {
  const recentFolders = store.get('recentFolders', []);
  const folder = recentFolders.find((f) => f.path === repoPath);
  if (!folder?.assignedAccount?.id) return null;

  const account = await accountManager.getAccount(folder.assignedAccount.id);
  if (!account) return null;
  const token = await accountManager.getToken(account.id);
  if (!token) return null;

  return {
    platform: account.platform,
    username: account.username,
    token,
  };
});

/**
 * Wrap every IPC handler with consistent error serialization & secret scrubbing.
 */
function safeHandle(channel, handler) {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      const data = await handler(event, ...args);
      if (data && typeof data === 'object' && '__raw' in data) {
        return data.__raw;
      }
      return data === undefined ? { success: true } : { success: true, data };
    } catch (error) {
      return { success: false, error: sanitizeErrorMessage(error) };
    }
  });
}

// --- Git operations ---
safeHandle('git:setRepo', async (_event, repoPath) => {
  if (!repoPath) {
    gitManager.clearCurrentRepo();
    return { success: true };
  }
  gitManager.setCurrentRepo(repoPath);
  return { __raw: { success: true } };
});

safeHandle('git:status', async () => await gitManager.status());
safeHandle('git:stage', async (_event, files) => { await gitManager.stage(files); });
safeHandle('git:unstage', async (_event, files) => { await gitManager.unstage(files); });
safeHandle('git:discard', async (_event, files) => { await gitManager.discard(files); });
safeHandle('git:commit', async (_event, message, options) => { await gitManager.commit(message, options); });
safeHandle('git:pull', async () => { await gitManager.pull(); });
safeHandle('git:push', async (_event, options) => { await gitManager.push(options); });
safeHandle('git:fetch', async (_event, options) => { await gitManager.fetch(options); });
safeHandle('git:branches', async () => await gitManager.branches());
safeHandle('git:checkout', async (_event, branch) => { await gitManager.checkout(branch); });
safeHandle('git:createBranch', async (_event, name) => { await gitManager.createBranch(name); });
safeHandle('git:deleteBranch', async (_event, name, force) => { await gitManager.deleteBranch(name, force); });
safeHandle('git:log', async (_event, limit) => await gitManager.log(limit));
safeHandle('git:showCommit', async (_event, hash) => await gitManager.showCommit(hash));
safeHandle('git:diff', async (_event, file, options) => await gitManager.diff(file, options));
safeHandle('git:getRemoteOrigin', async (_event, repoPath) => await gitManager.getRemoteOrigin(repoPath));
safeHandle('git:readGitignore', async () => await gitManager.readGitignore());
safeHandle('git:addToGitignore', async (_event, patterns, options) => await gitManager.addToGitignore(patterns, options));
safeHandle('git:removeFromGitignore', async (_event, pattern) => await gitManager.removeFromGitignore(pattern));

// --- App metadata & settings ---
safeHandle('app:getInfo', async () => ({
  name: app.getName() || 'GitDock',
  version: app.getVersion(),
  description: 'Compact, keyboard-first desktop Git client for developers.',
  author: 'Araix Rand',
  license: 'MIT',
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  node: process.versions.node,
  platform: process.platform,
  arch: process.arch,
  userDataPath: app.getPath('userData'),
}));

safeHandle('settings:get', async () => ({
  ...DEFAULT_SETTINGS,
  ...(store.get('settings', {}) || {}),
}));

safeHandle('settings:update', async (_event, partial) => {
  if (!partial || typeof partial !== 'object') {
    throw new Error('Invalid settings payload');
  }
  const current = { ...DEFAULT_SETTINGS, ...(store.get('settings', {}) || {}) };
  const next = { ...current };

  if (partial.theme === 'dark' || partial.theme === 'light') next.theme = partial.theme;
  if (typeof partial.defaultBranch === 'string' && partial.defaultBranch.trim()) {
    next.defaultBranch = partial.defaultBranch.trim().slice(0, 64);
  }
  if (typeof partial.pollIntervalSec === 'number' && [0, 5, 8, 15, 30].includes(partial.pollIntervalSec)) {
    next.pollIntervalSec = partial.pollIntervalSec;
  }
  if (typeof partial.autoFetch === 'boolean') next.autoFetch = partial.autoFetch;
  if (typeof partial.pruneOnFetch === 'boolean') next.pruneOnFetch = partial.pruneOnFetch;
  if (typeof partial.diffWrap === 'boolean') next.diffWrap = partial.diffWrap;
  if (typeof partial.confirmDiscard === 'boolean') next.confirmDiscard = partial.confirmDiscard;
  if (typeof partial.showTrayTitle === 'boolean') next.showTrayTitle = partial.showTrayTitle;

  store.set('settings', next);
  return next;
});

safeHandle('shell:openExternal', async (_event, url) => {
  if (!isSafeExternalUrl(url)) {
    throw new Error('Blocked unsafe URL protocol');
  }
  await shell.openExternal(url.trim());
});

safeHandle('shell:revealPath', async (_event, targetPath) => {
  if (!targetPath || typeof targetPath !== 'string' || !fs.existsSync(targetPath)) {
    throw new Error('Path does not exist on disk');
  }
  shell.showItemInFolder(targetPath);
});

// --- Folder / Project operations ---
safeHandle('dialog:openFolder', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory'],
  });
  if (result.canceled || !result.filePaths?.length) {
    return { __raw: { success: false, error: 'User canceled' } };
  }

  const folderPath = result.filePaths[0];
  const gitMarker = path.join(folderPath, '.git');
  const isGitRepo = fs.existsSync(gitMarker);

  if (!isGitRepo) {
    await gitManager.init(folderPath);
  }

  const name = path.basename(folderPath);
  const lastOpened = Date.now();
  const recentFolders = store.get('recentFolders', []);
  const existing = recentFolders.find((f) => f.path === folderPath);
  const filtered = recentFolders.filter((f) => f.path !== folderPath);

  const newFolder = {
    ...(existing || {}),
    path: folderPath,
    name,
    lastOpened,
  };
  const updated = [newFolder, ...filtered].slice(0, 30);
  store.set('recentFolders', updated);

  return newFolder;
});

safeHandle('folders:getRecent', async () => {
  const recentFolders = store.get('recentFolders', []);
  // Annotate whether folder still exists on disk for graceful UX
  return (Array.isArray(recentFolders) ? recentFolders : []).map((f) => ({
    ...f,
    missing: !fs.existsSync(f.path),
  }));
});

safeHandle('folders:remove', async (_event, folderPath) => {
  const recentFolders = store.get('recentFolders', []);
  const updated = recentFolders.filter((f) => f.path !== folderPath);
  store.set('recentFolders', updated);
  if (gitManager.currentRepo === folderPath) {
    gitManager.clearCurrentRepo();
  }
});

safeHandle('folders:rename', async (_event, oldPath, newName) => {
  if (!oldPath || typeof oldPath !== 'string' || !fs.existsSync(oldPath)) {
    throw new Error('Project folder not found on disk');
  }
  const check = validateFolderName(newName);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const parentDir = path.dirname(oldPath);
  const newPath = path.join(parentDir, check.value);

  if (!isPathInsideDir(newPath, parentDir)) {
    throw new Error('Invalid destination folder name');
  }
  if (newPath === oldPath) {
    return { path: oldPath, name: check.value };
  }
  if (fs.existsSync(newPath)) {
    throw new Error('A folder with that name already exists');
  }

  fs.renameSync(oldPath, newPath);

  if (gitManager.currentRepo === oldPath) {
    gitManager.setCurrentRepo(newPath);
  }

  const recentFolders = store.get('recentFolders', []);
  const updated = recentFolders.map((f) =>
    f.path === oldPath ? { ...f, path: newPath, name: check.value } : f
  );
  store.set('recentFolders', updated);

  return { path: newPath, name: check.value };
});

safeHandle('projects:setupAccount', async (_event, repoPath, account, remoteUrl) => {
  if (!account?.id) throw new Error('Please select a valid account');
  const storedAccount = await accountManager.getAccount(account.id);
  if (!storedAccount) throw new Error('Selected account no longer exists');

  const { cleanRemoteUrl } = await gitManager.setupProjectAccount(repoPath, storedAccount, remoteUrl);

  const recentFolders = store.get('recentFolders', []);
  const updated = recentFolders.map((f) =>
    f.path === repoPath
      ? {
          ...f,
          assignedAccount: {
            id: storedAccount.id,
            platform: storedAccount.platform,
            name: storedAccount.displayName || storedAccount.username,
          },
        }
      : f
  );
  store.set('recentFolders', updated);

  return { cleanRemoteUrl };
});

safeHandle('projects:unlinkAccount', async (_event, repoPath) => {
  const recentFolders = store.get('recentFolders', []);
  const updated = recentFolders.map((f) => {
    if (f.path === repoPath) {
      const { assignedAccount: _removed, ...rest } = f;
      return rest;
    }
    return f;
  });
  store.set('recentFolders', updated);
});

// --- Account management ---
safeHandle('accounts:get', async () => await accountManager.getAccounts());

safeHandle('accounts:save', async (_event, account, token) => {
  const trimmedToken = typeof token === 'string' ? token.trim() : '';
  const existing = account?.id ? await accountManager.getAccount(account.id) : null;

  // Validate new tokens before persisting; allow blank token when updating existing account metadata
  if (trimmedToken || !existing) {
    const check = await accountManager.validateToken(account.platform, trimmedToken, account.baseUrl);
    if (!check.valid) {
      throw new Error(check.error || 'Token validation failed');
    }
  }

  return await accountManager.saveAccount(account, trimmedToken);
});

safeHandle('accounts:validate', async (_event, platform, token, baseUrl) => {
  return await accountManager.validateToken(platform, token, baseUrl);
});

safeHandle('accounts:delete', async (_event, accountId) => {
  await accountManager.deleteAccount(accountId);
  // Clean up dangling references in recentFolders
  const recentFolders = store.get('recentFolders', []);
  const updated = recentFolders.map((f) => {
    if (f.assignedAccount?.id === accountId) {
      const { assignedAccount: _removed, ...rest } = f;
      return rest;
    }
    return f;
  });
  store.set('recentFolders', updated);
});

// --- GitHub API ---
safeHandle('github:createIssue', async (_event, accountId, owner, repo, title, body) =>
  await githubAPI.createIssue(accountId, owner, repo, title, body));
safeHandle('github:getIssues', async (_event, accountId, owner, repo, state) =>
  await githubAPI.getIssues(accountId, owner, repo, state));
safeHandle('github:getPullRequests', async (_event, accountId, owner, repo, state) =>
  await githubAPI.getPullRequests(accountId, owner, repo, state));
safeHandle('github:createPullRequest', async (_event, accountId, owner, repo, title, head, base, body) =>
  await githubAPI.createPullRequest(accountId, owner, repo, title, head, base, body));

// --- GitLab API ---
safeHandle('gitlab:createIssue', async (_event, accountId, projectId, title, description) =>
  await gitlabAPI.createIssue(accountId, projectId, title, description));
safeHandle('gitlab:getIssues', async (_event, accountId, projectId, state) =>
  await gitlabAPI.getIssues(accountId, projectId, state));
safeHandle('gitlab:getMergeRequests', async (_event, accountId, projectId, state) =>
  await gitlabAPI.getMergeRequests(accountId, projectId, state));
safeHandle('gitlab:createMergeRequest', async (_event, accountId, projectId, title, sourceBranch, targetBranch, description) =>
  await gitlabAPI.createMergeRequest(accountId, projectId, title, sourceBranch, targetBranch, description));

// --- Bitbucket API ---
safeHandle('bitbucket:createIssue', async (_event, accountId, workspace, repoSlug, title, content) =>
  await bitbucketAPI.createIssue(accountId, workspace, repoSlug, title, content));
safeHandle('bitbucket:getIssues', async (_event, accountId, workspace, repoSlug, state) =>
  await bitbucketAPI.getIssues(accountId, workspace, repoSlug, state));
safeHandle('bitbucket:getPullRequests', async (_event, accountId, workspace, repoSlug, state) =>
  await bitbucketAPI.getPullRequests(accountId, workspace, repoSlug, state));
safeHandle('bitbucket:createPullRequest', async (_event, accountId, workspace, repoSlug, title, sourceBranch, destinationBranch, description) =>
  await bitbucketAPI.createPullRequest(accountId, workspace, repoSlug, title, sourceBranch, destinationBranch, description));
