import React, { useState, useEffect, useRef, useMemo } from 'react';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';
import useStore from '../hooks/useStore';
import { detectPlatform } from '../utils/helpers';
import CommitBox from './CommitBox';
import BranchSwitcher from './BranchSwitcher';
import PlatformPanel from './PlatformPanel';
import LogViewer from './LogViewer';
import Logo from './Logo';
import {
  IconCommit,
  IconBranch,
  IconHistory,
  IconGlobe,
  IconSidebar,
  IconRefresh,
  IconArrowDown,
  IconArrowUp,
  IconDownload,
  IconFolder,
  IconPlus,
} from './Icons';

const isMac = window.electronAPI?.platform === 'darwin';

const RepoPanel = () => {
  const currentRepo = useRepoStore((s) => s.currentRepo);
  const status = useRepoStore((s) => s.status);
  const remoteOrigin = useRepoStore((s) => s.remoteOrigin);
  const recentFolders = useRepoStore((s) => s.recentFolders);
  const settings = useRepoStore((s) => s.settings);
  const activeTab = useRepoStore((s) => s.activeTab);
  const setActiveTab = useRepoStore((s) => s.setActiveTab);
  const sidebarCollapsed = useRepoStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useRepoStore((s) => s.toggleSidebar);
  const addToast = useRepoStore((s) => s.addToast);
  const requestConfirm = useRepoStore((s) => s.requestConfirm);

  const { setRepo, loadStatus, refreshAll, fetch: gitFetch, pull, push } = useGit();
  const { loadRecentFolders } = useStore();

  const [isSyncing, setIsSyncing] = useState(false);
  const [busyOp, setBusyOp] = useState(null); // 'fetch' | 'pull' | 'push' | null
  const inFlightRef = useRef(false);
  const autoFetchedRepoRef = useRef(null);
  const tabRefs = useRef({});

  const platform = useMemo(() => detectPlatform(remoteOrigin), [remoteOrigin]);

  const dirtyCount = status
    ? status.staged.length + status.unstaged.length + (status.conflicted?.length || 0)
    : 0;

  const tabs = useMemo(() => {
    const base = [
      { id: 'commit', label: 'Changes', badge: dirtyCount || null, Icon: IconCommit },
      { id: 'branches', label: 'Branches', Icon: IconBranch },
      { id: 'log', label: 'History', Icon: IconHistory },
    ];
    if (platform) {
      base.push({
        id: platform,
        label: platform.charAt(0).toUpperCase() + platform.slice(1),
        Icon: IconGlobe,
      });
    }
    return base;
  }, [dirtyCount, platform]);

  // Reset activeTab if switching to a repo without that platform tab
  useEffect(() => {
    if (!tabs.some((t) => t.id === activeTab)) {
      setActiveTab('commit');
    }
  }, [tabs, activeTab, setActiveTab]);

  // Safe background status polling (honors settings.pollIntervalSec, pauses when hidden)
  useEffect(() => {
    const intervalSec = Number(settings.pollIntervalSec ?? 8);
    if (!currentRepo || intervalSec <= 0) return undefined;

    let cancelled = false;
    const poll = async () => {
      if (cancelled || document.hidden || inFlightRef.current || busyOp) return;
      inFlightRef.current = true;
      setIsSyncing(true);
      try {
        await loadStatus();
      } finally {
        inFlightRef.current = false;
        if (!cancelled) setIsSyncing(false);
      }
    };

    const intervalId = setInterval(poll, intervalSec * 1000);
    const onFocus = () => { poll(); };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [currentRepo, loadStatus, busyOp, settings.pollIntervalSec]);

  // Optional auto-fetch once when opening a repo with a remote
  useEffect(() => {
    if (!settings.autoFetch || !currentRepo?.path || !remoteOrigin) return;
    if (autoFetchedRepoRef.current === currentRepo.path) return;
    autoFetchedRepoRef.current = currentRepo.path;
    gitFetch({ prune: Boolean(settings.pruneOnFetch) }).catch(() => {});
  }, [settings.autoFetch, settings.pruneOnFetch, currentRepo?.path, remoteOrigin, gitFetch]);

  const handleTabKeyDown = (e, idx) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') {
      return;
    }
    e.preventDefault();
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    const nextTab = tabs[nextIdx];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  const handleOpenFolder = async () => {
    const result = await window.electronAPI.folders.open();
    if (result?.success) {
      await loadRecentFolders();
      await setRepo(result.data.path);
    } else if (result?.error && result.error !== 'User canceled') {
      addToast(result.error, 'error');
    }
  };

  const handleRefresh = async () => {
    setIsSyncing(true);
    try {
      const res = await refreshAll();
      if (res && !res.success) addToast(res.error || 'Refresh failed', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleFetch = async () => {
    setBusyOp('fetch');
    try {
      const res = await gitFetch({ prune: Boolean(settings.pruneOnFetch) });
      if (res?.success) {
        addToast('Fetched from remote', 'success', 2000);
      } else {
        addToast(res?.error || 'Fetch failed', 'error');
      }
    } finally {
      setBusyOp(null);
    }
  };

  const handlePull = async () => {
    setBusyOp('pull');
    try {
      const res = await pull();
      if (res?.success) {
        addToast('Pulled latest changes', 'success', 2500);
      } else {
        addToast(res?.error || 'Pull failed', 'error');
      }
    } finally {
      setBusyOp(null);
    }
  };

  const handlePush = async () => {
    setBusyOp('push');
    try {
      const res = await push();
      if (res?.success) {
        addToast('Pushed commits to remote', 'success', 2500);
      } else {
        const msg = res?.error || 'Push failed';
        if (msg.toLowerCase().includes('fetch first') || msg.toLowerCase().includes('non-fast-forward')) {
          const shouldPull = await requestConfirm({
            title: 'Remote has new commits',
            message: 'Your local branch is behind the remote. Pull the latest changes now?',
            confirmLabel: 'Pull Now',
          });
          if (shouldPull) {
            const pullRes = await pull();
            if (pullRes?.success) addToast('Pulled latest changes', 'success', 2500);
            else addToast(pullRes?.error || 'Pull failed', 'error');
          }
        } else {
          addToast(msg, 'error');
        }
      }
    } finally {
      setBusyOp(null);
    }
  };

  if (!currentRepo) {
    return (
      <main className="flex-1 min-w-0 flex flex-col bg-bg-main overflow-hidden">
        <div
          className={`h-10 shrink-0 border-b border-border-main flex items-center px-3 gap-2 app-drag ${
            isMac && sidebarCollapsed ? 'pl-[74px]' : ''
          }`}
        >
          <button
            type="button"
            onClick={toggleSidebar}
            className="app-no-drag p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-main transition-colors"
            title="Toggle sidebar (⌘B)"
            aria-label="Toggle sidebar"
          >
            <IconSidebar className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center select-none">
          <Logo size={48} className="mb-3" />
          <h2 className="text-sm font-semibold text-text-main">Open a Git Repository</h2>
          <p className="mt-1 text-xs text-text-muted max-w-xs">
            Select a project from the sidebar, open a folder, or press <kbd className="font-mono px-1 py-0.5 rounded bg-bg-card border border-border-main text-[10px]">⌘K</kbd>.
          </p>
          <button
            type="button"
            onClick={handleOpenFolder}
            className="mt-4 px-3.5 py-1.5 bg-primary hover:bg-primary-hover text-white rounded text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <IconPlus className="w-3.5 h-3.5" />
            Open Folder
          </button>

          {recentFolders.length > 0 && (
            <div className="mt-6 w-full max-w-xs space-y-1 text-left">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted px-1 mb-1">
                Recent
              </div>
              {recentFolders.slice(0, 5).map((repo) => (
                <button
                  key={repo.path}
                  type="button"
                  onClick={() => setRepo(repo.path).then((r) => r && !r.success && addToast(r.error, 'error'))}
                  className="w-full px-2.5 py-1.5 rounded bg-bg-card border border-border-main hover:border-border-strong hover:bg-bg-hover/50 flex items-center gap-2 text-left transition-colors"
                >
                  <IconFolder className="w-3.5 h-3.5 text-primary shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-text-main truncate">{repo.name}</div>
                    <div className="text-[10px] font-mono text-text-muted truncate">{repo.path}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 min-w-0 flex flex-col bg-bg-main overflow-hidden">
      {/* Compact top toolbar */}
      <header
        className={`h-10 shrink-0 bg-bg-panel border-b border-border-main flex items-center justify-between px-2 gap-2 select-none app-drag ${
          isMac && sidebarCollapsed ? 'pl-[74px]' : ''
        }`}
      >
        <div className="flex items-center gap-1 min-w-0 flex-1 app-no-drag">
          <button
            type="button"
            onClick={toggleSidebar}
            className="p-1.5 rounded hover:bg-bg-hover text-text-muted hover:text-text-main transition-colors shrink-0"
            title="Toggle sidebar (⌘B)"
            aria-label="Toggle sidebar"
          >
            <IconSidebar className="w-3.5 h-3.5" />
          </button>

          <div
            role="tablist"
            aria-label="Repository views"
            className="flex items-center gap-0.5 overflow-x-auto no-scrollbar h-10"
          >
            {tabs.map((tab, idx) => {
              const selected = activeTab === tab.id;
              const TabIcon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  ref={(el) => { tabRefs.current[tab.id] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`h-10 px-2.5 flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selected ? 'text-text-main' : 'text-text-muted hover:text-text-main'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.badge ? (
                    <span className="text-[10px] font-mono px-1 rounded bg-primary-soft text-primary leading-tight">
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right compact git remote actions */}
        <div className="flex items-center gap-1 shrink-0 app-no-drag">
          {remoteOrigin && (
            <div className="flex items-center bg-bg-card border border-border-main rounded overflow-hidden">
              <button
                type="button"
                onClick={handleFetch}
                disabled={Boolean(busyOp)}
                className="h-6 px-2 text-[11px] font-medium text-text-secondary hover:text-text-main hover:bg-bg-hover disabled:opacity-45 flex items-center gap-1 transition-colors border-r border-border-main"
                title="Fetch --prune from origin"
              >
                <IconDownload className={`w-3 h-3 ${busyOp === 'fetch' ? 'animate-pulse' : ''}`} />
                <span className="hidden lg:inline">Fetch</span>
              </button>
              <button
                type="button"
                onClick={handlePull}
                disabled={Boolean(busyOp) || status?.detached}
                className="h-6 px-2 text-[11px] font-medium text-text-secondary hover:text-text-main hover:bg-bg-hover disabled:opacity-45 flex items-center gap-1 transition-colors border-r border-border-main"
                title="Pull latest commits"
              >
                <IconArrowDown className={`w-3 h-3 ${busyOp === 'pull' ? 'animate-bounce' : ''}`} />
                <span className="hidden lg:inline">Pull</span>
                {status?.behind > 0 && (
                  <span className="font-mono text-[10px] text-info">{status.behind}</span>
                )}
              </button>
              <button
                type="button"
                onClick={handlePush}
                disabled={Boolean(busyOp) || status?.detached || status?.hasCommits === false}
                className={`h-6 px-2 text-[11px] font-medium hover:bg-bg-hover disabled:opacity-45 flex items-center gap-1 transition-colors ${
                  status?.ahead > 0 ? 'text-primary font-semibold' : 'text-text-secondary hover:text-text-main'
                }`}
                title={!status?.tracking ? 'Push and set upstream origin' : 'Push commits to origin'}
              >
                <IconArrowUp className={`w-3 h-3 ${busyOp === 'push' ? 'animate-bounce' : ''}`} />
                <span className="hidden lg:inline">Push</span>
                {status?.ahead > 0 && (
                  <span className="font-mono text-[10px]">{status.ahead}</span>
                )}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isSyncing}
            className="h-6 w-6 rounded hover:bg-bg-hover text-text-muted hover:text-text-main flex items-center justify-center transition-colors disabled:opacity-50"
            title="Refresh status"
            aria-label="Refresh repository status"
          >
            <IconRefresh className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-primary' : ''}`} />
          </button>
        </div>
      </header>

      {/* Active tab panel */}
      <div
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className="flex-1 min-h-0 overflow-hidden"
      >
        {activeTab === 'commit' && <CommitBox />}
        {activeTab === 'branches' && <BranchSwitcher />}
        {activeTab === 'log' && <LogViewer />}
        {(activeTab === 'github' || activeTab === 'gitlab' || activeTab === 'bitbucket') && (
          <PlatformPanel platform={activeTab} remoteOrigin={remoteOrigin} />
        )}
      </div>
    </main>
  );
};

export default RepoPanel;
