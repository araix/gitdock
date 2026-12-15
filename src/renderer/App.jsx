import React, { useEffect } from 'react';
import Sidebar from './components/Sidebar';
import RepoPanel from './components/RepoPanel';
import AccountsModal from './components/AccountsModal';
import CommandPalette from './components/CommandPalette';
import IgnoreModal from './components/IgnoreModal';
import SettingsAboutModal from './components/SettingsAboutModal';
import ConfirmDialog from './components/ConfirmDialog';
import ToastContainer from './components/ToastContainer';
import useRepoStore from './store/repoStore';
import useStore from './hooks/useStore';
import { detectPlatform, formatRelativeTime } from './utils/helpers';
import { IconBranch, IconFolder, IconUser, IconCommand } from './components/Icons';

function StatusBar() {
  const currentRepo = useRepoStore((s) => s.currentRepo);
  const status = useRepoStore((s) => s.status);
  const recentFolders = useRepoStore((s) => s.recentFolders);
  const lastSyncedAt = useRepoStore((s) => s.lastSyncedAt);
  const toggleCommandPalette = useRepoStore((s) => s.toggleCommandPalette);
  const { revealPath } = useStore();

  const repoEntry = currentRepo ? recentFolders.find((f) => f.path === currentRepo.path) : null;
  const dirtyCount = status
    ? status.staged.length + status.unstaged.length + (status.conflicted?.length || 0)
    : 0;

  return (
    <footer className="h-6 shrink-0 bg-bg-sidebar border-t border-border-main px-2.5 flex items-center justify-between text-[11px] text-text-muted select-none">
      <div className="flex items-center gap-3 min-w-0">
        {currentRepo ? (
          <>
            <button
              type="button"
              onClick={() => revealPath(currentRepo.path)}
              className="flex items-center gap-1 hover:text-text-main truncate max-w-[300px] transition-colors font-mono"
              title={`Reveal ${currentRepo.path}`}
            >
              <IconFolder className="w-3 h-3 shrink-0" />
              <span className="truncate">{currentRepo.path}</span>
            </button>
            <span className="flex items-center gap-1 text-text-secondary shrink-0">
              <IconBranch className="w-3 h-3 text-primary" />
              <span className="font-mono font-medium">
                {status?.detached
                  ? 'DETACHED'
                  : status?.current || (status?.hasCommits === false ? 'unborn' : '—')}
              </span>
            </span>
            {status && (status.ahead > 0 || status.behind > 0) && (
              <span className="font-mono text-primary shrink-0">
                {status.ahead > 0 ? `↑${status.ahead}` : ''}
                {status.ahead > 0 && status.behind > 0 ? ' ' : ''}
                {status.behind > 0 ? `↓${status.behind}` : ''}
              </span>
            )}
            {status && (
              <span className={`font-mono shrink-0 ${dirtyCount > 0 ? 'text-warning' : 'text-success'}`}>
                {dirtyCount > 0 ? `${dirtyCount} changed` : 'clean'}
              </span>
            )}
            {repoEntry?.assignedAccount && (
              <span className="hidden sm:flex items-center gap-1 text-text-muted shrink-0">
                <IconUser className="w-3 h-3" />
                <span className="truncate max-w-[140px]">{repoEntry.assignedAccount.name}</span>
              </span>
            )}
          </>
        ) : (
          <span>Ready</span>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {lastSyncedAt && currentRepo && (
          <span className="hidden md:inline text-[10px] font-mono">
            synced {formatRelativeTime(lastSyncedAt)}
          </span>
        )}
        <button
          type="button"
          onClick={toggleCommandPalette}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-bg-hover hover:text-text-main transition-colors font-mono text-[10px]"
          title="Open Command Palette"
        >
          <IconCommand className="w-2.5 h-2.5" />
          <span>{window.electronAPI?.platform === 'darwin' ? '⌘K' : 'Ctrl+K'}</span>
        </button>
      </div>
    </footer>
  );
}

function App() {
  const theme = useRepoStore((s) => s.theme);
  const toggleCommandPalette = useRepoStore((s) => s.toggleCommandPalette);
  const toggleSidebar = useRepoStore((s) => s.toggleSidebar);
  const openSettingsModal = useRepoStore((s) => s.openSettingsModal);
  const setActiveTab = useRepoStore((s) => s.setActiveTab);
  const { loadRecentFolders, loadAccounts, loadSettings } = useStore();

  // Sync theme class on root element
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Hydrate settings, accounts & recent folders on startup
  useEffect(() => {
    loadSettings();
    loadRecentFolders();
    loadAccounts();
  }, [loadSettings, loadRecentFolders, loadAccounts]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        toggleCommandPalette();
      } else if (key === 'b') {
        e.preventDefault();
        toggleSidebar();
      } else if (key === ',') {
        e.preventDefault();
        openSettingsModal('settings');
      } else if (key === '1' || key === '2' || key === '3' || key === '4') {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const { remoteOrigin, currentRepo } = useRepoStore.getState();
        if (!currentRepo) return;
        const platform = detectPlatform(remoteOrigin);
        const order = ['commit', 'branches', 'log', ...(platform ? [platform] : [])];
        const target = order[Number(key) - 1];
        if (target) {
          e.preventDefault();
          setActiveTab(target);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleCommandPalette, toggleSidebar, openSettingsModal, setActiveTab]);

  return (
    <div className="h-screen w-screen bg-bg-main text-text-main flex flex-col overflow-hidden">
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <Sidebar />
        <RepoPanel />
      </div>
      <StatusBar />
      <AccountsModal />
      <CommandPalette />
      <IgnoreModal />
      <SettingsAboutModal />
      <ConfirmDialog />
      <ToastContainer />
    </div>
  );
}

export default App;
