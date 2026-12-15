import React, { useState, useEffect } from 'react';
import useRepoStore from '../store/repoStore';

const platformConfigs = {
  github: {
    parseRepo: (url) => {
      const match = url.match(/github\.com[\/:]([^\/]+)\/([^\/\.]+)/);
      return match ? { owner: match[1], repo: match[2], display: `${match[1]}/${match[2]}` } : null;
    },
    api: window.electronAPI.github,
    getIssues: (api, accountId, repoInfo) => api.getIssues(accountId, repoInfo.owner, repoInfo.repo),
    getPullRequests: (api, accountId, repoInfo) => api.getPullRequests(accountId, repoInfo.owner, repoInfo.repo),
    createIssue: (api, accountId, repoInfo, title, body) => api.createIssue(accountId, repoInfo.owner, repoInfo.repo, title, body),
    issueKey: 'number',
    prKey: 'number',
    userKey: 'login',
    prLabel: 'Pull Requests',
  },
  gitlab: {
    parseRepo: (url) => {
      const match = url.match(/(?:gitlab\.com|gitlab\.[^\/]+)[\/:](.+?)\/([^\/\.]+)(?:\.git)?$/);
      return match ? { projectPath: match[1], repo: match[2], display: `${match[1]}/${match[2]}` } : null;
    },
    api: window.electronAPI.gitlab,
    getIssues: (api, accountId, repoInfo) => api.getIssues(accountId, `${repoInfo.projectPath}/${repoInfo.repo}`),
    getPullRequests: (api, accountId, repoInfo) => api.getMergeRequests(accountId, `${repoInfo.projectPath}/${repoInfo.repo}`),
    createIssue: (api, accountId, repoInfo, title, body) => api.createIssue(accountId, `${repoInfo.projectPath}/${repoInfo.repo}`, title, body),
    issueKey: 'iid',
    prKey: 'iid',
    userKey: 'username',
    prLabel: 'Merge Requests',
  },
  bitbucket: {
    parseRepo: (url) => {
      const match = url.match(/bitbucket\.org[\/:]([^\/]+)\/([^\/\.]+)/);
      return match ? { workspace: match[1], repoSlug: match[2], display: `${match[1]}/${match[2]}` } : null;
    },
    api: window.electronAPI.bitbucket,
    getIssues: (api, accountId, repoInfo) => api.getIssues(accountId, repoInfo.workspace, repoInfo.repoSlug),
    getPullRequests: (api, accountId, repoInfo) => api.getPullRequests(accountId, repoInfo.workspace, repoInfo.repoSlug),
    createIssue: (api, accountId, repoInfo, title, body) => api.createIssue(accountId, repoInfo.workspace, repoInfo.repoSlug, title, { raw: body }),
    issueKey: 'id',
    prKey: 'id',
    userKey: 'username',
    prLabel: 'Pull Requests',
  },
};

function PlatformPanel({ platform, remoteOrigin }) {
  const { accounts } = useRepoStore();
  const [account, setAccount] = useState(null);
  const [issues, setIssues] = useState([]);
  const [pullRequests, setPullRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showCreateIssue, setShowCreateIssue] = useState(false);
  const [newIssue, setNewIssue] = useState({ title: '', body: '' });

  const config = platformConfigs[platform];
  const repoInfo = config.parseRepo(remoteOrigin);

  useEffect(() => {
    if (accounts.length > 0) {
      const acc = accounts.find(a => a.platform === platform);
      setAccount(acc);
    }
  }, [accounts, platform]);

  useEffect(() => {
    if (account && repoInfo) {
      loadData();
    }
  }, [account, repoInfo]);

  const loadData = async () => {
    if (!account || !repoInfo) return;

    setLoading(true);
    try {
      const [issuesResult, prsResult] = await Promise.all([
        config.getIssues(config.api, account.id, repoInfo),
        config.getPullRequests(config.api, account.id, repoInfo),
      ]);

      if (issuesResult.success) setIssues(issuesResult.data);
      if (prsResult.success) setPullRequests(prsResult.data);
    } catch (error) {
      console.error(`Failed to load ${platform} data:`, error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    if (!account || !repoInfo) return;

    try {
      const result = await config.createIssue(config.api, account.id, repoInfo, newIssue.title, newIssue.body);
      if (result.success) {
        setNewIssue({ title: '', body: '' });
        setShowCreateIssue(false);
        await loadData();
      } else {
        alert(result.error);
      }
    } catch (error) {
      console.error(`Failed to create ${platform} issue:`, error);
      alert(`Failed to create issue`);
    }
  };

  if (!repoInfo) {
    return <div className="text-zinc-400">Unable to parse {platform} repository from remote origin.</div>;
  }

  if (!account) {
    return <div className="text-zinc-400">No {platform} account configured. Please add a {platform} account in settings.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">{platform.charAt(0).toUpperCase() + platform.slice(1)} - {repoInfo.display}</h2>
        <button
          onClick={() => setShowCreateIssue(!showCreateIssue)}
          className="px-3 py-1 bg-green-600 hover:bg-green-500 rounded text-sm"
        >
          New Issue
        </button>
      </div>

      {showCreateIssue && (
        <form onSubmit={handleCreateIssue} className="bg-zinc-800 p-4 rounded space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Title</label>
            <input
              type="text"
              value={newIssue.title}
              onChange={(e) => setNewIssue({ ...newIssue, title: e.target.value })}
              className="w-full p-2 bg-zinc-700 border border-zinc-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={newIssue.body}
              onChange={(e) => setNewIssue({ ...newIssue, body: e.target.value })}
              className="w-full p-2 bg-zinc-700 border border-zinc-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={4}
            />
          </div>
          <div className="flex justify-end space-x-2">
            <button
              type="button"
              onClick={() => setShowCreateIssue(false)}
              className="px-4 py-2 bg-zinc-600 hover:bg-zinc-500 rounded"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded"
            >
              Create Issue
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h3 className="text-md font-medium mb-2">Issues ({issues.length})</h3>
          {loading ? (
            <div className="text-zinc-400">Loading...</div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {issues.slice(0, 10).map((issue) => (
                <div key={issue.id} className="p-3 bg-zinc-800 rounded">
                  <div className="font-medium">#{issue[config.issueKey]} {issue.title}</div>
                  <div className="text-sm text-zinc-400">by {issue.author ? issue.author[config.userKey] : issue.user ? issue.user[config.userKey] : 'unknown'}</div>
                </div>
              ))}
              {issues.length > 10 && <div className="text-zinc-400">... and {issues.length - 10} more</div>}
            </div>
          )}
        </div>

        <div>
          <h3 className="text-md font-medium mb-2">{config.prLabel} ({pullRequests.length})</h3>
          {loading ? (
            <div className="text-zinc-400">Loading...</div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {pullRequests.slice(0, 10).map((pr) => (
                <div key={pr.id} className="p-3 bg-zinc-800 rounded">
                  <div className="font-medium">#{pr[config.prKey]} {pr.title}</div>
                  <div className="text-sm text-zinc-400">by {pr.author ? pr.author[config.userKey] : pr.user ? pr.user[config.userKey] : 'unknown'}</div>
                </div>
              ))}
              {pullRequests.length > 10 && <div className="text-zinc-400">... and {pullRequests.length - 10} more</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PlatformPanel;