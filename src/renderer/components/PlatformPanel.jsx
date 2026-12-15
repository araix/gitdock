import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import useRepoStore from '../store/repoStore';
import useStore from '../hooks/useStore';
import { remoteToWebUrl, formatRelativeTime } from '../utils/helpers';
import { IconRefresh, IconPlus, IconExternal, IconUser, IconAlert } from './Icons';

const platformConfigs = {
  github: {
    parseRepo: (url) => {
      if (!url || typeof url !== 'string') return null;
      const match = url.match(/github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i);
      return match ? { owner: match[1], repo: match[2], display: `${match[1]}/${match[2]}` } : null;
    },
    getApi: () => window.electronAPI.github,
    getIssues: (api, accountId, repoInfo, state) => api.getIssues(accountId, repoInfo.owner, repoInfo.repo, state),
    getPullRequests: (api, accountId, repoInfo, state) => api.getPullRequests(accountId, repoInfo.owner, repoInfo.repo, state),
    createIssue: (api, accountId, repoInfo, title, body) => api.createIssue(accountId, repoInfo.owner, repoInfo.repo, title, body),
    createPullRequest: (api, accountId, repoInfo, title, head, base, body) =>
      api.createPullRequest(accountId, repoInfo.owner, repoInfo.repo, title, head, base, body),
    issueKey: 'number',
    prKey: 'number',
    userKey: 'login',
    prLabel: 'Pull Requests',
    prShort: 'PR',
  },
  gitlab: {
    parseRepo: (url) => {
      if (!url || typeof url !== 'string') return null;
      const match = url.match(/(?:gitlab\.com|gitlab\.[^/:]+)[/:](.+?)\/([^/]+?)(?:\.git)?\/?$/i);
      return match ? { projectPath: match[1], repo: match[2], display: `${match[1]}/${match[2]}` } : null;
    },
    getApi: () => window.electronAPI.gitlab,
    getIssues: (api, accountId, repoInfo, state) => api.getIssues(accountId, `${repoInfo.projectPath}/${repoInfo.repo}`, state),
    getPullRequests: (api, accountId, repoInfo, state) => api.getMergeRequests(accountId, `${repoInfo.projectPath}/${repoInfo.repo}`, state),
    createIssue: (api, accountId, repoInfo, title, body) => api.createIssue(accountId, `${repoInfo.projectPath}/${repoInfo.repo}`, title, body),
    createPullRequest: (api, accountId, repoInfo, title, head, base, body) =>
      api.createMergeRequest(accountId, `${repoInfo.projectPath}/${repoInfo.repo}`, title, head, base, body),
    issueKey: 'iid',
    prKey: 'iid',
    userKey: 'username',
    prLabel: 'Merge Requests',
    prShort: 'MR',
  },
  bitbucket: {
    parseRepo: (url) => {
      if (!url || typeof url !== 'string') return null;
      const match = url.match(/bitbucket\.org[/:]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i);
      return match ? { workspace: match[1], repoSlug: match[2], display: `${match[1]}/${match[2]}` } : null;
    },
    getApi: () => window.electronAPI.bitbucket,
    getIssues: (api, accountId, repoInfo, state) => api.getIssues(accountId, repoInfo.workspace, repoInfo.repoSlug, state),
    getPullRequests: (api, accountId, repoInfo, state) => api.getPullRequests(accountId, repoInfo.workspace, repoInfo.repoSlug, state),
    createIssue: (api, accountId, repoInfo, title, body) => api.createIssue(accountId, repoInfo.workspace, repoInfo.repoSlug, title, { raw: body }),
    createPullRequest: (api, accountId, repoInfo, title, head, base, body) =>
      api.createPullRequest(accountId, repoInfo.workspace, repoInfo.repoSlug, title, head, base, body),
    issueKey: 'id',
    prKey: 'id',
    userKey: 'username',
    prLabel: 'Pull Requests',
    prShort: 'PR',
  },
};

function getAuthorName(item, userKey) {
  return (
    item?.author?.[userKey] ||
    item?.user?.[userKey] ||
    item?.author?.display_name ||
    item?.user?.display_name ||
    item?.author?.name ||
    'unknown'
  );
}

function getItemUrl(item) {
  return item?.html_url || item?.web_url || item?.links?.html?.href || null;
}

function PlatformPanel({ platform, remoteOrigin }) {
  const accounts = useRepoStore((s) => s.accounts);
  const currentRepo = useRepoStore((s) => s.currentRepo);
  const recentFolders = useRepoStore((s) => s.recentFolders);
  const branches = useRepoStore((s) => s.branches);
  const defaultBranchSetting = useRepoStore((s) => s.settings.defaultBranch);
  const setShowAccountsModal = useRepoStore((s) => s.setShowAccountsModal);
  const addToast = useRepoStore((s) => s.addToast);
  const { openExternal } = useStore();

  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [stateFilter, setStateFilter] = useState('open');
  const [issues, setIssues] = useState([]);
  const [pullRequests, setPullRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeForm, setActiveForm] = useState(null); // 'issue' | 'pr' | null
  const [submitting, setSubmitting] = useState(false);
  const [newIssue, setNewIssue] = useState({ title: '', body: '' });
  const [newPr, setNewPr] = useState({ title: '', head: '', base: 'main', body: '' });

  const lastFetchRef = useRef({});
  const reqIdRef = useRef(0);

  const config = platformConfigs[platform];
  const repoInfo = useMemo(() => config?.parseRepo(remoteOrigin) || null, [config, remoteOrigin]);
  const webUrl = useMemo(() => remoteToWebUrl(remoteOrigin), [remoteOrigin]);

  const platformAccounts = useMemo(
    () => accounts.filter((a) => a.platform === platform),
    [accounts, platform]
  );

  // Pick assigned account or first matching platform account
  useEffect(() => {
    if (platformAccounts.length === 0) {
      setSelectedAccountId(null);
      return;
    }
    const repoEntry = recentFolders.find((f) => f.path === currentRepo?.path);
    const assigned = repoEntry?.assignedAccount;
    if (assigned && assigned.platform === platform && platformAccounts.some((a) => a.id === assigned.id)) {
      setSelectedAccountId(assigned.id);
      return;
    }
    setSelectedAccountId((prev) =>
      prev && platformAccounts.some((a) => a.id === prev) ? prev : platformAccounts[0].id
    );
  }, [platformAccounts, platform, currentRepo?.path, recentFolders]);

  // Pre-fill PR head branch from current branch
  useEffect(() => {
    if (activeForm === 'pr' && branches?.current) {
      const preferredBase = defaultBranchSetting || 'main';
      const defaultBase = branches.local?.includes(preferredBase)
        ? preferredBase
        : branches.local?.includes('main')
          ? 'main'
          : branches.local?.includes('master')
            ? 'master'
            : preferredBase;
      setNewPr((prev) => ({
        ...prev,
        head: prev.head || branches.current,
        base: prev.base || defaultBase,
      }));
    }
  }, [activeForm, branches, defaultBranchSetting]);

  const account = useMemo(
    () => platformAccounts.find((a) => a.id === selectedAccountId) || null,
    [platformAccounts, selectedAccountId]
  );

  const loadData = useCallback(async (force = false) => {
    if (!config || !account || !repoInfo) return;
    const cacheKey = `${account.id}-${repoInfo.display}-${stateFilter}`;
    const last = lastFetchRef.current[cacheKey];
    if (!force && last && Date.now() - last.at < 30000) {
      setIssues(last.issues);
      setPullRequests(last.pullRequests);
      setError(null);
      return;
    }

    const reqId = ++reqIdRef.current;
    setLoading(true);
    setError(null);

    try {
      const api = config.getApi();
      const [issuesResult, prsResult] = await Promise.all([
        config.getIssues(api, account.id, repoInfo, stateFilter),
        config.getPullRequests(api, account.id, repoInfo, stateFilter),
      ]);
      if (reqId !== reqIdRef.current) return;

      const nextIssues = issuesResult?.success && Array.isArray(issuesResult.data) ? issuesResult.data : [];
      const nextPrs = prsResult?.success && Array.isArray(prsResult.data) ? prsResult.data : [];

      setIssues(nextIssues);
      setPullRequests(nextPrs);

      if (!issuesResult?.success) {
        setError(String(issuesResult?.error || 'Failed to load issues'));
      } else if (!prsResult?.success) {
        setError(String(prsResult?.error || `Failed to load ${config.prLabel.toLowerCase()}`));
      } else {
        lastFetchRef.current[cacheKey] = { at: Date.now(), issues: nextIssues, pullRequests: nextPrs };
      }
    } catch (err) {
      if (reqId === reqIdRef.current) {
        setError(String(err?.message || 'Request failed'));
      }
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, [config, account, repoInfo, stateFilter]);

  // Clear stale data when switching repo/platform/account
  useEffect(() => {
    setIssues([]);
    setPullRequests([]);
    setError(null);
    setActiveForm(null);
    if (account && repoInfo) {
      loadData(false);
    }
  }, [account?.id, repoInfo?.display, stateFilter, loadData]);

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    if (!account || !repoInfo || !newIssue.title.trim()) return;
    setSubmitting(true);
    try {
      const res = await config.createIssue(config.getApi(), account.id, repoInfo, newIssue.title.trim(), newIssue.body.trim());
      if (res?.success) {
        setNewIssue({ title: '', body: '' });
        setActiveForm(null);
        addToast('Issue created', 'success', 2500);
        await loadData(true);
      } else {
        addToast(res?.error || 'Failed to create issue', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePr = async (e) => {
    e.preventDefault();
    if (!account || !repoInfo || !newPr.title.trim() || !newPr.head.trim() || !newPr.base.trim()) return;
    setSubmitting(true);
    try {
      const res = await config.createPullRequest(
        config.getApi(),
        account.id,
        repoInfo,
        newPr.title.trim(),
        newPr.head.trim(),
        newPr.base.trim(),
        newPr.body.trim()
      );
      if (res?.success) {
        setNewPr({ title: '', head: '', base: 'main', body: '' });
        setActiveForm(null);
        addToast(`${config.prShort} created`, 'success', 2500);
        await loadData(true);
      } else {
        addToast(res?.error || `Failed to create ${config.prShort}`, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!config || !repoInfo) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center text-text-muted">
        <IconAlert className="w-6 h-6 mb-2 opacity-60" />
        <p className="text-xs font-medium text-text-secondary">Could not parse {platform} repository from remote origin</p>
        {remoteOrigin && <p className="text-[11px] font-mono mt-1">{remoteOrigin}</p>}
      </div>
    );
  }

  if (!account) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center text-text-muted">
        <IconUser className="w-6 h-6 mb-2 opacity-60" />
        <p className="text-xs font-medium text-text-secondary">No {platform} account connected</p>
        <p className="text-[11px] mt-1">Add a token in Accounts to view issues and {config.prLabel.toLowerCase()}.</p>
        <button
          type="button"
          onClick={() => setShowAccountsModal(true)}
          className="mt-3 h-7 px-3 rounded bg-primary hover:bg-primary-hover text-white text-xs font-medium transition-colors"
        >
          Connect Account
        </button>
      </div>
    );
  }

  const renderItem = (item, keyProp) => {
    const url = getItemUrl(item);
    const author = getAuthorName(item, config.userKey);
    return (
      <div
        key={item.id ?? item[keyProp]}
        className="px-3 py-2 hover:bg-bg-hover/60 transition-colors flex items-start justify-between gap-2 group"
      >
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-text-main leading-snug break-words">
            <span className="font-mono text-text-muted mr-1.5">#{item[keyProp]}</span>
            {item.title}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10.5px] text-text-muted">
            <span>{author}</span>
            {(item.created_at || item.created_on) && (
              <span className="font-mono">{formatRelativeTime(item.created_at || item.created_on)}</span>
            )}
            {item.state && (
              <span className="font-mono uppercase text-[9.5px] px-1 rounded bg-bg-panel border border-border-main">
                {item.state}
              </span>
            )}
          </div>
        </div>
        {url && (
          <button
            type="button"
            onClick={() => openExternal(url)}
            className="p-1 rounded text-text-muted hover:text-primary hover:bg-bg-card opacity-0 group-hover:opacity-100 focus-visible:opacity-100 shrink-0 transition-opacity"
            title="Open in browser"
            aria-label={`Open #${item[keyProp]} in browser`}
          >
            <IconExternal className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="max-w-5xl mx-auto space-y-3">
        {/* Compact toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-bg-card border border-border-main rounded-md px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold capitalize text-text-main">{platform}</span>
            <span className="text-text-muted">/</span>
            {webUrl ? (
              <button
                type="button"
                onClick={() => openExternal(webUrl)}
                className="text-xs font-mono text-primary hover:underline flex items-center gap-1 truncate"
                title={`Open ${webUrl}`}
              >
                <span className="truncate">{repoInfo.display}</span>
                <IconExternal className="w-3 h-3 shrink-0" />
              </button>
            ) : (
              <span className="text-xs font-mono text-text-secondary truncate">{repoInfo.display}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {platformAccounts.length > 1 && (
              <select
                value={selectedAccountId || ''}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                aria-label="Account"
                className="h-7 px-2 bg-bg-input border border-border-main rounded text-[11px] text-text-main focus:outline-none focus:border-primary"
              >
                {platformAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.displayName}</option>
                ))}
              </select>
            )}

            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              aria-label="Filter state"
              className="h-7 px-2 bg-bg-input border border-border-main rounded text-[11px] text-text-secondary focus:outline-none focus:border-primary"
            >
              <option value="open">Open</option>
              <option value="closed">Closed</option>
              <option value="all">All</option>
            </select>

            <button
              type="button"
              onClick={() => setActiveForm((f) => (f === 'issue' ? null : 'issue'))}
              className={`h-7 px-2.5 rounded text-xs font-medium flex items-center gap-1 transition-colors ${
                activeForm === 'issue'
                  ? 'bg-bg-hover text-text-main border border-border-strong'
                  : 'bg-primary hover:bg-primary-hover text-white'
              }`}
            >
              <IconPlus className="w-3 h-3" />
              Issue
            </button>

            <button
              type="button"
              onClick={() => setActiveForm((f) => (f === 'pr' ? null : 'pr'))}
              className={`h-7 px-2.5 rounded text-xs font-medium flex items-center gap-1 border transition-colors ${
                activeForm === 'pr'
                  ? 'bg-bg-hover border-border-strong text-text-main'
                  : 'bg-bg-main border-border-main hover:bg-bg-hover text-text-main'
              }`}
            >
              <IconPlus className="w-3 h-3" />
              {config.prShort}
            </button>

            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={loading}
              className="h-7 w-7 rounded hover:bg-bg-hover text-text-muted hover:text-text-main flex items-center justify-center transition-colors"
              title="Force refresh"
              aria-label="Refresh platform data"
            >
              <IconRefresh className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-primary' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="px-3 py-2 rounded-md bg-danger/10 border border-danger/30 flex items-center gap-2 text-xs text-danger">
            <IconAlert className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 break-words">
              {error.toLowerCase().includes('rate limit')
                ? 'API rate limit exceeded. Wait before retrying or switch accounts.'
                : error}
            </span>
            <button
              type="button"
              onClick={() => loadData(true)}
              className="px-2 py-0.5 rounded bg-danger/20 hover:bg-danger/30 text-[11px] font-medium shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {activeForm === 'issue' && (
          <form onSubmit={handleCreateIssue} className="bg-bg-card border border-border-strong rounded-md p-3 space-y-2.5 animate-in">
            <div className="text-xs font-semibold text-text-main">New Issue</div>
            <input
              autoFocus
              type="text"
              required
              value={newIssue.title}
              onChange={(e) => setNewIssue((p) => ({ ...p, title: e.target.value }))}
              placeholder="Issue title"
              className="w-full h-8 px-2.5 bg-bg-input border border-border-main rounded text-xs text-text-main focus:outline-none focus:border-primary"
            />
            <textarea
              value={newIssue.body}
              onChange={(e) => setNewIssue((p) => ({ ...p, body: e.target.value }))}
              placeholder="Description (markdown supported)"
              rows={3}
              className="w-full px-2.5 py-2 bg-bg-input border border-border-main rounded text-xs text-text-main focus:outline-none focus:border-primary resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveForm(null)}
                className="h-7 px-3 rounded border border-border-main bg-bg-main hover:bg-bg-hover text-xs text-text-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !newIssue.title.trim()}
                className="h-7 px-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-45 text-white text-xs font-medium"
              >
                {submitting ? 'Creating…' : 'Create Issue'}
              </button>
            </div>
          </form>
        )}

        {activeForm === 'pr' && (
          <form onSubmit={handleCreatePr} className="bg-bg-card border border-border-strong rounded-md p-3 space-y-2.5 animate-in">
            <div className="text-xs font-semibold text-text-main">New {config.prLabel.slice(0, -1)}</div>
            <input
              autoFocus
              type="text"
              required
              value={newPr.title}
              onChange={(e) => setNewPr((p) => ({ ...p, title: e.target.value }))}
              placeholder="Title"
              className="w-full h-8 px-2.5 bg-bg-input border border-border-main rounded text-xs text-text-main focus:outline-none focus:border-primary"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                  Source (head)
                </label>
                <input
                  type="text"
                  required
                  value={newPr.head}
                  onChange={(e) => setNewPr((p) => ({ ...p, head: e.target.value }))}
                  placeholder="feature/my-branch"
                  className="w-full h-7 px-2 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted mb-1">
                  Target (base)
                </label>
                <input
                  type="text"
                  required
                  value={newPr.base}
                  onChange={(e) => setNewPr((p) => ({ ...p, base: e.target.value }))}
                  placeholder="main"
                  className="w-full h-7 px-2 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main focus:outline-none focus:border-primary"
                />
              </div>
            </div>
            <textarea
              value={newPr.body}
              onChange={(e) => setNewPr((p) => ({ ...p, body: e.target.value }))}
              placeholder="Description (optional)"
              rows={3}
              className="w-full px-2.5 py-2 bg-bg-input border border-border-main rounded text-xs text-text-main focus:outline-none focus:border-primary resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveForm(null)}
                className="h-7 px-3 rounded border border-border-main bg-bg-main hover:bg-bg-hover text-xs text-text-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !newPr.title.trim() || !newPr.head.trim() || !newPr.base.trim()}
                className="h-7 px-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-45 text-white text-xs font-medium"
              >
                {submitting ? 'Creating…' : `Create ${config.prShort}`}
              </button>
            </div>
          </form>
        )}

        {/* Side-by-side compact lists */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="bg-bg-card border border-border-main rounded-md overflow-hidden">
            <div className="px-3 py-1.5 bg-bg-panel border-b border-border-main flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Issues</span>
              <span className="text-[10px] font-mono text-text-muted">{issues.length}</span>
            </div>
            <div className="divide-y divide-border-main/60 max-h-[60vh] overflow-y-auto">
              {loading ? (
                <div className="p-6 text-center text-xs text-text-muted">Loading issues…</div>
              ) : issues.length === 0 ? (
                <div className="p-6 text-center text-xs text-text-muted">No {stateFilter} issues</div>
              ) : (
                issues.map((item) => renderItem(item, config.issueKey))
              )}
            </div>
          </section>

          <section className="bg-bg-card border border-border-main rounded-md overflow-hidden">
            <div className="px-3 py-1.5 bg-bg-panel border-b border-border-main flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{config.prLabel}</span>
              <span className="text-[10px] font-mono text-text-muted">{pullRequests.length}</span>
            </div>
            <div className="divide-y divide-border-main/60 max-h-[60vh] overflow-y-auto">
              {loading ? (
                <div className="p-6 text-center text-xs text-text-muted">Loading {config.prLabel.toLowerCase()}…</div>
              ) : pullRequests.length === 0 ? (
                <div className="p-6 text-center text-xs text-text-muted">No {stateFilter} {config.prLabel.toLowerCase()}</div>
              ) : (
                pullRequests.map((item) => renderItem(item, config.prKey))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default PlatformPanel;
