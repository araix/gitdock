const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Git operations
  git: {
    setRepo: (repoPath) => ipcRenderer.invoke('git:setRepo', repoPath),
    status: () => ipcRenderer.invoke('git:status'),
    stage: (files) => ipcRenderer.invoke('git:stage', files),
    unstage: (files) => ipcRenderer.invoke('git:unstage', files),
    commit: (message) => ipcRenderer.invoke('git:commit', message),
    pull: () => ipcRenderer.invoke('git:pull'),
    push: () => ipcRenderer.invoke('git:push'),
    fetch: () => ipcRenderer.invoke('git:fetch'),
    branches: () => ipcRenderer.invoke('git:branches'),
    checkout: (branch) => ipcRenderer.invoke('git:checkout', branch),
    createBranch: (name) => ipcRenderer.invoke('git:createBranch', name),
     deleteBranch: (name) => ipcRenderer.invoke('git:deleteBranch', name),
     log: (limit) => ipcRenderer.invoke('git:log', limit),
     diff: (file) => ipcRenderer.invoke('git:diff', file),
     getRemoteOrigin: () => ipcRenderer.invoke('git:getRemoteOrigin'),
  },
  // Store operations
  store: {
    get: (key) => ipcRenderer.invoke('store:get', key),
    set: (key, value) => ipcRenderer.invoke('store:set', key, value),
  },
  // Folder operations
  folders: {
    open: () => ipcRenderer.invoke('dialog:openFolder'),
    getRecent: () => ipcRenderer.invoke('folders:getRecent'),
    remove: (path) => ipcRenderer.invoke('folders:remove', path),
    rename: (path, newName) => ipcRenderer.invoke('folders:rename', path, newName),
  },
  // Account operations
  accounts: {
    get: () => ipcRenderer.invoke('accounts:get'),
    save: (account, token) => ipcRenderer.invoke('accounts:save', account, token),
    delete: (accountId) => ipcRenderer.invoke('accounts:delete', accountId),
  },
  // GitHub operations
  github: {
    getUserRepos: (accountId) => ipcRenderer.invoke('github:getUserRepos', accountId),
    getOrgRepos: (accountId, org) => ipcRenderer.invoke('github:getOrgRepos', accountId, org),
    createIssue: (accountId, owner, repo, title, body) => ipcRenderer.invoke('github:createIssue', accountId, owner, repo, title, body),
    getIssues: (accountId, owner, repo, state) => ipcRenderer.invoke('github:getIssues', accountId, owner, repo, state),
    getPullRequests: (accountId, owner, repo, state) => ipcRenderer.invoke('github:getPullRequests', accountId, owner, repo, state),
    createPullRequest: (accountId, owner, repo, title, head, base, body) => ipcRenderer.invoke('github:createPullRequest', accountId, owner, repo, title, head, base, body),
  },
  // GitLab operations
  gitlab: {
    getUserProjects: (accountId) => ipcRenderer.invoke('gitlab:getUserProjects', accountId),
    getGroupProjects: (accountId, groupId) => ipcRenderer.invoke('gitlab:getGroupProjects', accountId, groupId),
    createIssue: (accountId, projectId, title, description) => ipcRenderer.invoke('gitlab:createIssue', accountId, projectId, title, description),
    getIssues: (accountId, projectId, state) => ipcRenderer.invoke('gitlab:getIssues', accountId, projectId, state),
    getMergeRequests: (accountId, projectId, state) => ipcRenderer.invoke('gitlab:getMergeRequests', accountId, projectId, state),
    createMergeRequest: (accountId, projectId, title, sourceBranch, targetBranch, description) => ipcRenderer.invoke('gitlab:createMergeRequest', accountId, projectId, title, sourceBranch, targetBranch, description),
  },
  // Bitbucket operations
  bitbucket: {
    getUserRepos: (accountId) => ipcRenderer.invoke('bitbucket:getUserRepos', accountId),
    getWorkspaceRepos: (accountId, workspace) => ipcRenderer.invoke('bitbucket:getWorkspaceRepos', accountId, workspace),
    createIssue: (accountId, workspace, repoSlug, title, content) => ipcRenderer.invoke('bitbucket:createIssue', accountId, workspace, repoSlug, title, content),
    getIssues: (accountId, workspace, repoSlug, state) => ipcRenderer.invoke('bitbucket:getIssues', accountId, workspace, repoSlug, state),
    getPullRequests: (accountId, workspace, repoSlug, state) => ipcRenderer.invoke('bitbucket:getPullRequests', accountId, workspace, repoSlug, state),
    createPullRequest: (accountId, workspace, repoSlug, title, sourceBranch, destinationBranch, description) => ipcRenderer.invoke('bitbucket:createPullRequest', accountId, workspace, repoSlug, title, sourceBranch, destinationBranch, description),
  },
  // Tray operations
  tray: {
    setStatus: (status) => ipcRenderer.invoke('tray:setStatus', status),
  },
});
