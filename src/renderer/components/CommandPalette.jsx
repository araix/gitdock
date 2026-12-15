import React, { useState, useEffect, useMemo, useRef } from 'react';
import Fuse from 'fuse.js';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';
import useStore from '../hooks/useStore';
import { detectPlatform } from '../utils/helpers';
import { IconSearch, IconFolder, IconCommit, IconBranch, IconHistory, IconGlobe, IconRefresh, IconUser, IconSun, IconMoon, IconSidebar, IconArrowUp, IconArrowDown, IconDownload, IconPlus, IconEyeOff, IconFileText, IconSettings, IconInfo } from './Icons';

function CommandPalette() {
  const show = useRepoStore((s) => s.showCommandPalette);
  const setShow = useRepoStore((s) => s.setShowCommandPalette);
  const currentRepo = useRepoStore((s) => s.currentRepo);
  const recentFolders = useRepoStore((s) => s.recentFolders);
  const remoteOrigin = useRepoStore((s) => s.remoteOrigin);
  const theme = useRepoStore((s) => s.theme);
  const settings = useRepoStore((s) => s.settings);
  const setActiveTab = useRepoStore((s) => s.setActiveTab);
  const setShowAccountsModal = useRepoStore((s) => s.setShowAccountsModal);
  const openSettingsModal = useRepoStore((s) => s.openSettingsModal);
  const openIgnoreModal = useRepoStore((s) => s.openIgnoreModal);
  const selectedDiff = useRepoStore((s) => s.selectedDiff);
  const toggleSidebar = useRepoStore((s) => s.toggleSidebar);
  const addToast = useRepoStore((s) => s.addToast);

  const git = useGit();
  const { loadRecentFolders, updateSettings } = useStore();

  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const itemRefs = useRef([]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (show && !dialog.open) {
      setSearch('');
      setSelectedIndex(0);
      dialog.showModal();
      setTimeout(() => inputRef.current?.focus(), 0);
    } else if (!show && dialog.open) {
      dialog.close();
    }
  }, [show]);

  const allCommands = useMemo(() => {
    const list = [];
    const platform = detectPlatform(remoteOrigin);

    if (currentRepo) {
      list.push(
        {
          id: 'view-commit',
          group: 'View',
          name: 'Go to Changes',
          shortcut: '⌘1',
          Icon: IconCommit,
          keywords: ['commit', 'changes', 'diff', 'stage'],
          action: () => setActiveTab('commit'),
        },
        {
          id: 'view-branches',
          group: 'View',
          name: 'Go to Branches',
          shortcut: '⌘2',
          Icon: IconBranch,
          keywords: ['branches', 'checkout', 'switch'],
          action: () => setActiveTab('branches'),
        },
        {
          id: 'view-log',
          group: 'View',
          name: 'Go to History',
          shortcut: '⌘3',
          Icon: IconHistory,
          keywords: ['history', 'log', 'commits'],
          action: () => setActiveTab('log'),
        },
        ...(platform
          ? [
              {
                id: 'view-platform',
                group: 'View',
                name: `Go to ${platform.charAt(0).toUpperCase() + platform.slice(1)}`,
                shortcut: '⌘4',
                Icon: IconGlobe,
                keywords: [platform, 'issues', 'pull requests', 'pr', 'mr'],
                action: () => setActiveTab(platform),
              },
            ]
          : []),
        {
          id: 'git-refresh',
          group: 'Git',
          name: 'Refresh Status',
          Icon: IconRefresh,
          keywords: ['status', 'reload', 'refresh', 'sync'],
          action: async () => {
            const res = await git.refreshAll();
            if (res?.success) addToast('Repository refreshed', 'success', 1800);
            else addToast(res?.error || 'Refresh failed', 'error');
          },
        },
        {
          id: 'git-stage-all',
          group: 'Git',
          name: 'Stage All Changes',
          Icon: IconPlus,
          keywords: ['stage', 'add', 'all'],
          action: async () => {
            const res = await git.stage('.');
            if (res?.success) addToast('All changes staged', 'success', 2000);
            else addToast(res?.error || 'Stage failed', 'error');
          },
        },
        {
          id: 'git-unstage-all',
          group: 'Git',
          name: 'Unstage All Changes',
          Icon: IconRefresh,
          keywords: ['unstage', 'reset', 'all'],
          action: async () => {
            const res = await git.unstage('.');
            if (res?.success) addToast('All changes unstaged', 'success', 2000);
            else addToast(res?.error || 'Unstage failed', 'error');
          },
        },
        {
          id: 'git-fetch',
          group: 'Git',
          name: 'Fetch Remote',
          Icon: IconDownload,
          keywords: ['fetch', 'prune', 'remote'],
          action: async () => {
            const res = await git.fetch({ prune: Boolean(settings.pruneOnFetch) });
            if (res?.success) addToast('Fetched from origin', 'success', 2000);
            else addToast(res?.error || 'Fetch failed', 'error');
          },
        },
        {
          id: 'git-pull',
          group: 'Git',
          name: 'Pull Latest Commits',
          Icon: IconArrowDown,
          keywords: ['pull', 'download', 'remote'],
          action: async () => {
            const res = await git.pull();
            if (res?.success) addToast('Pulled latest changes', 'success', 2200);
            else addToast(res?.error || 'Pull failed', 'error');
          },
        },
        {
          id: 'git-push',
          group: 'Git',
          name: 'Push Commits',
          Icon: IconArrowUp,
          keywords: ['push', 'upload', 'remote'],
          action: async () => {
            const res = await git.push();
            if (res?.success) addToast('Pushed commits', 'success', 2200);
            else addToast(res?.error || 'Push failed', 'error');
          },
        },
        {
          id: 'git-manage-gitignore',
          group: 'Git',
          name: 'Manage .gitignore Rules…',
          Icon: IconFileText,
          keywords: ['gitignore', 'ignore', 'exclude', 'rules', 'folder', 'type'],
          action: () => openIgnoreModal({ mode: 'manage' }),
        },
        ...(selectedDiff
          ? [
              {
                id: 'git-ignore-selected',
                group: 'Git',
                name: `Add "${selectedDiff.path}" to .gitignore…`,
                Icon: IconEyeOff,
                keywords: ['gitignore', 'ignore', 'file', 'type', 'folder', selectedDiff.path],
                action: () => openIgnoreModal({ mode: 'mark', file: selectedDiff }),
              },
            ]
          : [])
      );
    }

    list.push(
      {
        id: 'open-folder',
        group: 'App',
        name: 'Open Repository Folder…',
        Icon: IconFolder,
        keywords: ['open', 'add', 'folder', 'init', 'repo'],
        action: async () => {
          const res = await window.electronAPI.folders.open();
          if (res?.success) {
            await loadRecentFolders();
            await git.setRepo(res.data.path);
          } else if (res?.error && res.error !== 'User canceled') {
            addToast(res.error, 'error');
          }
        },
      },
      {
        id: 'open-accounts',
        group: 'App',
        name: 'Manage Accounts',
        Icon: IconUser,
        keywords: ['accounts', 'tokens', 'github', 'gitlab', 'bitbucket', 'auth'],
        action: () => setShowAccountsModal(true),
      },
      {
        id: 'open-settings',
        group: 'App',
        name: 'Open Settings',
        shortcut: '⌘,',
        Icon: IconSettings,
        keywords: ['settings', 'preferences', 'config', 'options', 'poll', 'fetch'],
        action: () => openSettingsModal('settings'),
      },
      {
        id: 'open-about',
        group: 'App',
        name: 'About GitDock',
        Icon: IconInfo,
        keywords: ['about', 'version', 'info', 'shortcuts', 'license'],
        action: () => openSettingsModal('about'),
      },
      {
        id: 'toggle-sidebar',
        group: 'App',
        name: 'Toggle Sidebar',
        shortcut: '⌘B',
        Icon: IconSidebar,
        keywords: ['sidebar', 'collapse', 'hide', 'show'],
        action: () => toggleSidebar(),
      },
      {
        id: 'toggle-theme',
        group: 'App',
        name: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        Icon: theme === 'dark' ? IconSun : IconMoon,
        keywords: ['theme', 'dark', 'light', 'appearance'],
        action: () => updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' }),
      }
    );

    for (const repo of recentFolders) {
      if (repo.path === currentRepo?.path) continue;
      list.push({
        id: `switch-${repo.path}`,
        group: 'Repositories',
        name: `Switch to ${repo.name}`,
        subtitle: repo.path,
        Icon: IconFolder,
        keywords: ['switch', 'repo', 'project', repo.name],
        action: async () => {
          const res = await git.setRepo(repo.path);
          if (res && !res.success) addToast(res.error || 'Failed to open repo', 'error');
        },
      });
    }

    return list;
  }, [currentRepo, remoteOrigin, recentFolders, theme, settings.pruneOnFetch, git, loadRecentFolders, updateSettings, setActiveTab, setShowAccountsModal, openSettingsModal, openIgnoreModal, selectedDiff, toggleSidebar, addToast]);

  const fuse = useMemo(
    () =>
      new Fuse(allCommands, {
        keys: ['name', 'group', 'keywords', 'subtitle'],
        threshold: 0.35,
      }),
    [allCommands]
  );

  const filtered = useMemo(() => {
    const q = search.trim();
    if (!q) return allCommands.slice(0, 14);
    return fuse.search(q).slice(0, 14).map((r) => r.item);
  }, [search, fuse, allCommands]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  useEffect(() => {
    itemRefs.current[selectedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const runCommand = (cmd) => {
    setShow(false);
    setSearch('');
    Promise.resolve(cmd.action()).catch((err) => {
      addToast(err?.message || 'Command failed', 'error');
    });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, Math.max(filtered.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) runCommand(filtered[selectedIndex]);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-label="Command palette"
      onClose={() => {
        if (useRepoStore.getState().showCommandPalette) setShow(false);
        setSearch('');
      }}
      className="gd-dialog gd-palette"
    >
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border-main bg-bg-panel shrink-0">
        <IconSearch className="w-3.5 h-3.5 text-text-muted shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a command or repository name..."
          className="flex-1 bg-transparent text-xs text-text-main outline-none placeholder:text-text-muted"
        />
        <kbd className="text-[10px] font-mono text-text-muted px-1 py-0.5 border border-border-main rounded bg-bg-card">
          Esc
        </kbd>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        {filtered.length === 0 ? (
          <div className="py-6 text-center text-xs text-text-muted">No matching commands</div>
        ) : (
          filtered.map((cmd, idx) => {
            const CmdIcon = cmd.Icon;
            const active = idx === selectedIndex;
            return (
              <button
                key={cmd.id}
                ref={(el) => { itemRefs.current[idx] = el; }}
                type="button"
                onClick={() => runCommand(cmd)}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`w-full px-2.5 py-1.5 rounded flex items-center gap-2.5 text-left transition-colors ${
                  active ? 'bg-primary-soft text-text-main' : 'text-text-secondary hover:bg-bg-hover'
                }`}
              >
                <CmdIcon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-primary' : 'text-text-muted'}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate">{cmd.name}</div>
                  {cmd.subtitle && (
                    <div className="text-[10px] font-mono text-text-muted truncate">{cmd.subtitle}</div>
                  )}
                </div>
                <span className="text-[10px] font-mono text-text-muted shrink-0">
                  {cmd.shortcut || cmd.group}
                </span>
              </button>
            );
          })
        )}
      </div>
    </dialog>
  );
}

export default CommandPalette;
