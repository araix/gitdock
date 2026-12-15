import React, { useEffect, useState, useRef, useMemo } from 'react';
import useRepoStore from '../store/repoStore';
import useStore from '../hooks/useStore';
import useGit from '../hooks/useGit';
import { getBasename } from '../utils/helpers';
import AssignAccountModal from './AssignAccountModal';
import Logo from './Logo';
import {
  IconFolder,
  IconPlus,
  IconUser,
  IconSun,
  IconMoon,
  IconSearch,
  IconMore,
  IconEdit,
  IconLink,
  IconTrash,
  IconExternal,
  IconAlert,
  IconSettings,
} from './Icons';

const isMac = window.electronAPI?.platform === 'darwin';

const Sidebar = () => {
  const currentRepo = useRepoStore((s) => s.currentRepo);
  const status = useRepoStore((s) => s.status);
  const recentFolders = useRepoStore((s) => s.recentFolders);
  const accounts = useRepoStore((s) => s.accounts);
  const sidebarCollapsed = useRepoStore((s) => s.sidebarCollapsed);
  const setShowAccountsModal = useRepoStore((s) => s.setShowAccountsModal);
  const openSettingsModal = useRepoStore((s) => s.openSettingsModal);
  const settings = useRepoStore((s) => s.settings);
  const setCurrentRepo = useRepoStore((s) => s.setCurrentRepo);
  const theme = useRepoStore((s) => s.theme);
  const addToast = useRepoStore((s) => s.addToast);
  const requestConfirm = useRepoStore((s) => s.requestConfirm);

  const { loadRecentFolders, removeProject, renameProject, revealPath, updateSettings } = useStore();
  const { setRepo } = useGit();

  const [renamingPath, setRenamingPath] = useState(null);
  const [newName, setNewName] = useState('');
  const [filter, setFilter] = useState('');
  const [contextMenu, setContextMenu] = useState(null);
  const [assigningProject, setAssigningProject] = useState(null);
  const renameSubmittingRef = useRef(false);

  // Close context menu on click/escape/resize
  useEffect(() => {
    const close = () => setContextMenu(null);
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Update tray status safely (re-runs when menu bar title preference changes)
  useEffect(() => {
    const trayStatus = currentRepo
      ? `${currentRepo.name} (${status?.detached ? 'detached' : status?.current || '—'})`
      : '';
    window.electronAPI?.tray?.setStatus(trayStatus).catch(() => {});
  }, [currentRepo, status, settings.showTrayTitle]);

  const filteredFolders = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return recentFolders;
    return recentFolders.filter(
      (f) => f.name?.toLowerCase().includes(q) || f.path?.toLowerCase().includes(q)
    );
  }, [recentFolders, filter]);

  const openContextMenu = (e, repo) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 188;
    const menuHeight = 148;
    const rect = e.currentTarget.getBoundingClientRect();
    const rawX = e.type === 'contextmenu' ? e.clientX : rect.left;
    const rawY = e.type === 'contextmenu' ? e.clientY : rect.bottom + 2;
    const x = Math.min(rawX, Math.max(8, window.innerWidth - menuWidth - 8));
    const y = Math.min(rawY, Math.max(8, window.innerHeight - menuHeight - 8));
    setContextMenu({ repo, x, y });
  };

  const handleOpenFolder = async () => {
    const result = await window.electronAPI.folders.open();
    if (result?.success) {
      await loadRecentFolders();
      const openRes = await setRepo(result.data.path);
      if (openRes && !openRes.success) {
        addToast(openRes.error || 'Opened folder, but failed to read Git status', 'error');
      } else {
        addToast(`Opened ${result.data.name}`, 'success', 2200);
      }
    } else if (result?.error && result.error !== 'User canceled') {
      addToast(result.error, 'error');
    }
  };

  const handleSelectRepo = async (repo) => {
    if (repo.missing) {
      const remove = await requestConfirm({
        title: 'Folder not found',
        message: `"${repo.path}" no longer exists on disk. Remove it from GitDock?`,
        confirmLabel: 'Remove',
        danger: true,
      });
      if (remove) {
        await removeProject(repo.path);
        if (currentRepo?.path === repo.path) setCurrentRepo(null);
      }
      return;
    }
    const res = await setRepo(repo.path);
    if (res && !res.success) {
      addToast(res.error || 'Failed to open repository', 'error');
    }
  };

  const handleRemoveProject = async (repo) => {
    const confirmed = await requestConfirm({
      title: 'Remove project from GitDock?',
      message: `"${repo.name}" will be removed from your recent list. Files on disk will remain untouched.`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!confirmed) return;

    const result = await removeProject(repo.path);
    if (result?.success) {
      if (currentRepo?.path === repo.path) {
        setCurrentRepo(null);
      }
      addToast(`Removed ${repo.name}`, 'info', 2200);
    } else {
      addToast(result?.error || 'Failed to remove project', 'error');
    }
  };

  const startRename = (repo) => {
    renameSubmittingRef.current = false;
    setRenamingPath(repo.path);
    setNewName(repo.name);
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (renameSubmittingRef.current) return;
    const trimmed = newName.trim();
    if (!trimmed || trimmed === getBasename(renamingPath)) {
      setRenamingPath(null);
      return;
    }

    renameSubmittingRef.current = true;
    const result = await renameProject(renamingPath, trimmed);
    renameSubmittingRef.current = false;

    if (result?.success) {
      if (currentRepo?.path === renamingPath) {
        await setRepo(result.data.path);
      }
      setRenamingPath(null);
      addToast(`Renamed to ${result.data.name}`, 'success', 2200);
    } else {
      addToast(result?.error || 'Failed to rename folder', 'error');
    }
  };

  if (sidebarCollapsed) return null;

  return (
    <aside
      aria-label="Repositories"
      className="w-56 shrink-0 bg-bg-sidebar border-r border-border-main flex flex-col select-none"
    >
      {/* Top bar (draggable on macOS) */}
      <div
        className={`h-10 shrink-0 border-b border-border-main flex items-center justify-between px-2.5 app-drag ${
          isMac ? 'pl-[74px]' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Logo size={20} />
          <span className="text-xs font-semibold tracking-tight text-text-main truncate">
            GitDock
          </span>
        </div>
        <button
          type="button"
          onClick={handleOpenFolder}
          className="app-no-drag p-1 rounded hover:bg-bg-hover text-text-secondary hover:text-text-main transition-colors"
          title="Open or initialize repository"
          aria-label="Add repository"
        >
          <IconPlus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filter input when several projects exist */}
      {recentFolders.length > 3 && (
        <div className="p-2 pb-1">
          <div className="relative">
            <IconSearch className="w-3 h-3 text-text-muted absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter repos..."
              aria-label="Filter repositories"
              className="w-full h-7 pl-6 pr-2 bg-bg-input border border-border-main rounded text-[11px] text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      )}

      {/* Repository list */}
      <div className="flex-1 min-h-0 overflow-y-auto px-1.5 py-2 space-y-0.5">
        <div className="px-2 pb-1 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Repositories
          </span>
          <span className="text-[10px] font-mono text-text-muted">{recentFolders.length}</span>
        </div>

        {recentFolders.length === 0 ? (
          <div className="px-2 py-4 text-center space-y-2">
            <p className="text-[11px] text-text-muted">No repositories yet</p>
            <button
              type="button"
              onClick={handleOpenFolder}
              className="w-full py-1.5 px-2.5 bg-primary hover:bg-primary-hover text-white rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <IconPlus className="w-3 h-3" />
              Open Folder
            </button>
          </div>
        ) : filteredFolders.length === 0 ? (
          <div className="px-2 py-3 text-[11px] text-text-muted text-center">No matches</div>
        ) : (
          filteredFolders.map((repo) => {
            const isActive = currentRepo?.path === repo.path;
            const dirtyCount = isActive && status
              ? status.staged.length + status.unstaged.length + (status.conflicted?.length || 0)
              : 0;

            return (
              <div key={repo.path} className="group relative">
                {renamingPath === repo.path ? (
                  <form onSubmit={handleRenameSubmit} className="px-1 py-0.5">
                    <input
                      autoFocus
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          setRenamingPath(null);
                        }
                      }}
                      onBlur={() => {
                        if (!renameSubmittingRef.current) setRenamingPath(null);
                      }}
                      aria-label="New folder name"
                      className="w-full h-7 px-2 bg-bg-input border border-primary rounded text-xs text-text-main outline-none font-mono"
                    />
                  </form>
                ) : (
                  <div
                    onContextMenu={(e) => openContextMenu(e, repo)}
                    className={`flex items-center rounded transition-colors border-l-2 ${
                      isActive
                        ? 'bg-bg-hover/90 border-primary text-text-main'
                        : 'border-transparent text-text-secondary hover:bg-bg-hover/55 hover:text-text-main'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectRepo(repo)}
                      className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left"
                      title={repo.missing ? `Missing: ${repo.path}` : repo.path}
                    >
                      {repo.missing ? (
                        <IconAlert className="w-3.5 h-3.5 text-danger shrink-0" />
                      ) : (
                        <IconFolder
                          className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-primary' : 'text-text-muted'}`}
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className={`text-xs truncate leading-tight ${isActive ? 'font-semibold' : 'font-medium'} ${repo.missing ? 'line-through opacity-70' : ''}`}>
                          {repo.name}
                        </div>
                        {repo.assignedAccount ? (
                          <div className="text-[10px] text-text-muted truncate leading-tight mt-0.5">
                            {repo.assignedAccount.platform} · {repo.assignedAccount.name}
                          </div>
                        ) : isActive && status?.current ? (
                          <div className="text-[10px] font-mono text-text-muted truncate leading-tight mt-0.5">
                            {status.detached ? 'detached' : status.current}
                          </div>
                        ) : null}
                      </div>
                      {dirtyCount > 0 && (
                        <span
                          className="text-[10px] font-mono font-semibold text-warning shrink-0"
                          title={`${dirtyCount} changed file${dirtyCount === 1 ? '' : 's'}`}
                        >
                          {dirtyCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openContextMenu(e, repo)}
                      className="p-1 mr-1 rounded text-text-muted hover:text-text-main hover:bg-bg-card opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                      aria-label={`Actions for ${repo.name}`}
                      title="More actions"
                    >
                      <IconMore className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Compact bottom controls */}
      <div className="p-1.5 border-t border-border-main flex items-center justify-between gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setShowAccountsModal(true)}
          className="flex-1 h-7 px-2 rounded hover:bg-bg-hover text-xs text-text-secondary hover:text-text-main flex items-center gap-1.5 transition-colors"
        >
          <IconUser className="w-3.5 h-3.5" />
          <span>Accounts</span>
          <span className="ml-auto text-[10px] font-mono text-text-muted bg-bg-card border border-border-main rounded px-1">
            {accounts.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => openSettingsModal('settings')}
          className="h-7 w-7 rounded hover:bg-bg-hover text-text-secondary hover:text-text-main flex items-center justify-center transition-colors"
          title="Settings & About (⌘,)"
          aria-label="Open Settings"
        >
          <IconSettings className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' })}
          className="h-7 w-7 rounded hover:bg-bg-hover text-text-secondary hover:text-text-main flex items-center justify-center transition-colors"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? <IconSun className="w-3.5 h-3.5" /> : <IconMoon className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Viewport-clamped context menu */}
      {contextMenu && (
        <div
          role="menu"
          className="fixed z-[120] w-48 bg-bg-card border border-border-strong rounded-md shadow-xl py-1 animate-in"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              startRename(contextMenu.repo);
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left text-xs text-text-main hover:bg-bg-hover flex items-center gap-2 transition-colors"
          >
            <IconEdit className="w-3.5 h-3.5 text-text-muted" />
            Rename Folder
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAssigningProject(contextMenu.repo);
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left text-xs text-text-main hover:bg-bg-hover flex items-center gap-2 transition-colors"
          >
            <IconLink className="w-3.5 h-3.5 text-text-muted" />
            Assign Account
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              revealPath(contextMenu.repo.path);
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left text-xs text-text-main hover:bg-bg-hover flex items-center gap-2 transition-colors"
          >
            <IconExternal className="w-3.5 h-3.5 text-text-muted" />
            Reveal in Folder
          </button>
          <div className="h-px bg-border-main my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = contextMenu.repo;
              setContextMenu(null);
              handleRemoveProject(target);
            }}
            className="w-full px-3 py-1.5 text-left text-xs text-danger hover:bg-danger/10 flex items-center gap-2 transition-colors"
          >
            <IconTrash className="w-3.5 h-3.5" />
            Remove from GitDock
          </button>
        </div>
      )}

      {assigningProject && (
        <AssignAccountModal
          project={assigningProject}
          onClose={() => setAssigningProject(null)}
        />
      )}
    </aside>
  );
};

export default Sidebar;
