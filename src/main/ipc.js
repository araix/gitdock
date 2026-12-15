import { ipcMain, dialog } from 'electron';
import store from './store.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import gitManager from './git.js';
import AccountManager from './accounts.js';
import GitHubAPI from './github.js';
import GitLabAPI from './gitlab.js';
import BitbucketAPI from './bitbucket.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const accountManager = new AccountManager(store);
const githubAPI = new GitHubAPI(accountManager);
const gitlabAPI = new GitLabAPI(accountManager);
const bitbucketAPI = new BitbucketAPI(accountManager);

// Set current repository
ipcMain.handle('git:setRepo', async (event, repoPath) => {
  try {
    gitManager.setCurrentRepo(repoPath);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Git operations
ipcMain.handle('git:status', async () => {
  try {
    const data = await gitManager.status();
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:stage', async (event, files) => {
  try {
    await gitManager.stage(files);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:unstage', async (event, files) => {
  try {
    await gitManager.unstage(files);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:commit', async (event, message) => {
  try {
    await gitManager.commit(message);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:pull', async () => {
  try {
    await gitManager.pull();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:push', async () => {
  try {
    await gitManager.push();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:fetch', async () => {
  try {
    await gitManager.fetch();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:branches', async () => {
  try {
    const data = await gitManager.branches();
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:checkout', async (event, branch) => {
  try {
    await gitManager.checkout(branch);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:createBranch', async (event, name) => {
  try {
    await gitManager.createBranch(name);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:deleteBranch', async (event, name) => {
  try {
    await gitManager.deleteBranch(name);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:log', async (event, limit) => {
  try {
    const data = await gitManager.log(limit);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:diff', async (event, file) => {
  try {
    const data = await gitManager.diff(file);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('git:getRemoteOrigin', async () => {
  try {
    const data = await gitManager.getRemoteOrigin();
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Placeholder IPC handlers for future expansion


// Store handlers
ipcMain.handle('store:get', async (event, key) => {
  try {
    const value = store.get(key);
    return { success: true, data: value };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('store:set', async (event, key, value) => {
  try {
    store.set(key, value);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Dialog handlers
ipcMain.handle('dialog:openFolder', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory']
  });
  if (result.canceled) {
    return { success: false, error: 'User canceled' };
  }

  const folderPath = result.filePaths[0];
  const isGitRepo = fs.existsSync(path.join(folderPath, '.git'));

  if (!isGitRepo) {
    try {
      await gitManager.init(folderPath);
    } catch (error) {
      return { success: false, error: `Failed to initialize Git repository: ${error.message}` };
    }
  }

  const name = path.basename(folderPath);
  const lastOpened = Date.now();

  // Get current recent folders
  const recentFolders = store.get('recentFolders', []);

  // Remove if already exists
  const filtered = recentFolders.filter(f => f.path !== folderPath);

  // Add new one at the beginning
  const newFolder = { path: folderPath, name, lastOpened };
  const updated = [newFolder, ...filtered].slice(0, 20); // Max 20

  store.set('recentFolders', updated);

  return { success: true, data: newFolder };
});

// Get recent folders
ipcMain.handle('folders:getRecent', async () => {
  try {
    const recentFolders = store.get('recentFolders', []);
    return { success: true, data: recentFolders };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Remove folder from recents
ipcMain.handle('folders:remove', async (event, folderPath) => {
  try {
    const recentFolders = store.get('recentFolders', []);
    const updated = recentFolders.filter(f => f.path !== folderPath);
    store.set('recentFolders', updated);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Rename folder on disk and in recents
ipcMain.handle('folders:rename', async (event, oldPath, newName) => {
  try {
    const parentDir = path.dirname(oldPath);
    const newPath = path.join(parentDir, newName);

    if (fs.existsSync(newPath)) {
      return { success: false, error: 'A folder with that name already exists' };
    }

    // Rename on disk
    fs.renameSync(oldPath, newPath);

    // Update in recents
    const recentFolders = store.get('recentFolders', []);
    const updated = recentFolders.map(f => {
      if (f.path === oldPath) {
        return { ...f, path: newPath, name: newName };
      }
      return f;
    });
    store.set('recentFolders', updated);

    return { success: true, data: { path: newPath, name: newName } };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Account management
ipcMain.handle('accounts:get', async () => {
  try {
    const data = await accountManager.getAccounts();
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('accounts:save', async (event, account, token) => {
  try {
    // Validate token first
    const isValid = await accountManager.validateToken(account.platform, token, account.baseUrl);
    if (!isValid) {
      return { success: false, error: 'Invalid token' };
    }
    const data = await accountManager.saveAccount(account, token);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('accounts:delete', async (event, accountId) => {
  try {
    await accountManager.deleteAccount(accountId);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// GitHub API
ipcMain.handle('github:getUserRepos', async (event, accountId) => {
  try {
    const data = await githubAPI.getUserRepos(accountId);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('github:getOrgRepos', async (event, accountId, org) => {
  try {
    const data = await githubAPI.getOrgRepos(accountId, org);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('github:createIssue', async (event, accountId, owner, repo, title, body) => {
  try {
    const data = await githubAPI.createIssue(accountId, owner, repo, title, body);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('github:getIssues', async (event, accountId, owner, repo, state) => {
  try {
    const data = await githubAPI.getIssues(accountId, owner, repo, state);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('github:getPullRequests', async (event, accountId, owner, repo, state) => {
  try {
    const data = await githubAPI.getPullRequests(accountId, owner, repo, state);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('github:createPullRequest', async (event, accountId, owner, repo, title, head, base, body) => {
  try {
    const data = await githubAPI.createPullRequest(accountId, owner, repo, title, head, base, body);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// GitLab API
ipcMain.handle('gitlab:getUserProjects', async (event, accountId) => {
  try {
    const data = await gitlabAPI.getUserProjects(accountId);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('gitlab:getGroupProjects', async (event, accountId, groupId) => {
  try {
    const data = await gitlabAPI.getGroupProjects(accountId, groupId);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('gitlab:createIssue', async (event, accountId, projectId, title, description) => {
  try {
    const data = await gitlabAPI.createIssue(accountId, projectId, title, description);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('gitlab:getIssues', async (event, accountId, projectId, state) => {
  try {
    const data = await gitlabAPI.getIssues(accountId, projectId, state);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('gitlab:getMergeRequests', async (event, accountId, projectId, state) => {
  try {
    const data = await gitlabAPI.getMergeRequests(accountId, projectId, state);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('gitlab:createMergeRequest', async (event, accountId, projectId, title, sourceBranch, targetBranch, description) => {
  try {
    const data = await gitlabAPI.createMergeRequest(accountId, projectId, title, sourceBranch, targetBranch, description);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Bitbucket API
ipcMain.handle('bitbucket:getUserRepos', async (event, accountId) => {
  try {
    const data = await bitbucketAPI.getUserRepos(accountId);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('bitbucket:getWorkspaceRepos', async (event, accountId, workspace) => {
  try {
    const data = await bitbucketAPI.getWorkspaceRepos(accountId, workspace);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('bitbucket:createIssue', async (event, accountId, workspace, repoSlug, title, content) => {
  try {
    const data = await bitbucketAPI.createIssue(accountId, workspace, repoSlug, title, content);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('bitbucket:getIssues', async (event, accountId, workspace, repoSlug, state) => {
  try {
    const data = await bitbucketAPI.getIssues(accountId, workspace, repoSlug, state);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('bitbucket:getPullRequests', async (event, accountId, workspace, repoSlug, state) => {
  try {
    const data = await bitbucketAPI.getPullRequests(accountId, workspace, repoSlug, state);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('bitbucket:createPullRequest', async (event, accountId, workspace, repoSlug, title, sourceBranch, destinationBranch, description) => {
  try {
    const data = await bitbucketAPI.createPullRequest(accountId, workspace, repoSlug, title, sourceBranch, destinationBranch, description);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});