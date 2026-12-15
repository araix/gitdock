const { contextBridge, ipcRenderer } = require('electron');

// Expose protected, narrowly scoped APIs to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,

  // Git operations
  git: {
    setRepo: (repoPath) => ipcRenderer.invoke('git:setRepo', repoPath),
    status: () => ipcRenderer.invoke('git:status'),
    stage: (files) => ipcRenderer.invoke('git:stage', files),
    unstage: (files) => ipcRenderer.invoke('git:unstage', files),
    discard: (files) => ipcRenderer.invoke('git:discard', files),
    commit: (message, options) => ipcRenderer.invoke('git:commit', message, options),
    pull: () => ipcRenderer.invoke('git:pull'),
    push: (options) => ipcRenderer.invoke('git:push', options),
    fetch: (options) => ipcRenderer.invoke('git:fetch', options),
    branches: () => ipcRenderer.invoke('git:branches'),
    checkout: (branch) => ipcRenderer.invoke('git:checkout', branch),
    createBranch: (name) => ipcRenderer.invoke('git:createBranch', name),
    deleteBranch: (name, force) => ipcRenderer.invoke('git:deleteBranch', name, force),
    log: (limit) => ipcRenderer.invoke('git:log', limit),
    showCommit: (hash) => ipcRenderer.invoke('git:showCommit', hash),
    diff: (file, options) => ipcRenderer.invoke('git:diff', file, options),
    getRemoteOrigin: (repoPath) => ipcRenderer.invoke('git:getRemoteOrigin', repoPath),
    readGitignore: () => ipcRenderer.invoke('git:readGitignore'),
    addToGitignore: (patterns, options) => ipcRenderer.invoke('git:addToGitignore', patterns, options),
    removeFromGitignore: (pattern) => ipcRenderer.invoke('git:removeFromGitignore', pattern),
  },

  // App metadata & preferences
  app: {
    getInfo: () => ipcRenderer.invoke('app:getInfo'),
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (partial) => ipcRenderer.invoke('settings:update', partial),
  },

  // Shell / OS helpers
  shell: {
    openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
    revealPath: (targetPath) => ipcRenderer.invoke('shell:revealPath', targetPath),
  },

  // Folder / project operations
  folders: {
    open: () => ipcRenderer.invoke('dialog:openFolder'),
    getRecent: () => ipcRenderer.invoke('folders:getRecent'),
    remove: (folderPath) => ipcRenderer.invoke('folders:remove', folderPath),
    rename: (folderPath, newName) => ipcRenderer.invoke('folders:rename', folderPath, newName),
    setupAccount: (folderPath, account, remoteUrl) => ipcRenderer.invoke('projects:setupAccount', folderPath, account, remoteUrl),
    unlinkAccount: (folderPath) => ipcRenderer.invoke('projects:unlinkAccount', folderPath),
  },

  // Account operations (tokens remain strictly in OS keychain)
  accounts: {
    get: () => ipcRenderer.invoke('accounts:get'),
    save: (account, token) => ipcRenderer.invoke('accounts:save', account, token),
    validate: (platform, token, baseUrl) => ipcRenderer.invoke('accounts:validate', platform, token, baseUrl),
    delete: (accountId) => ipcRenderer.invoke('accounts:delete', accountId),
  },

  // GitHub operations
  github: {
    createIssue: (accountId, owner, repo, title, body) => ipcRenderer.invoke('github:createIssue', accountId, owner, repo, title, body),
    getIssues: (accountId, owner, repo, state) => ipcRenderer.invoke('github:getIssues', accountId, owner, repo, state),
    getPullRequests: (accountId, owner, repo, state) => ipcRenderer.invoke('github:getPullRequests', accountId, owner, repo, state),
    createPullRequest: (accountId, owner, repo, title, head, base, body) => ipcRenderer.invoke('github:createPullRequest', accountId, owner, repo, title, head, base, body),
  },

  // GitLab operations
  gitlab: {
    createIssue: (accountId, projectId, title, description) => ipcRenderer.invoke('gitlab:createIssue', accountId, projectId, title, description),
    getIssues: (accountId, projectId, state) => ipcRenderer.invoke('gitlab:getIssues', accountId, projectId, state),
    getMergeRequests: (accountId, projectId, state) => ipcRenderer.invoke('gitlab:getMergeRequests', accountId, projectId, state),
    createMergeRequest: (accountId, projectId, title, sourceBranch, targetBranch, description) => ipcRenderer.invoke('gitlab:createMergeRequest', accountId, projectId, title, sourceBranch, targetBranch, description),
  },

  // Bitbucket operations
  bitbucket: {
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
