import React, { useState, useEffect, useRef } from 'react';
import useRepoStore, { DEFAULT_SETTINGS } from '../store/repoStore';
import useStore from '../hooks/useStore';
import { copyToClipboard } from '../utils/helpers';
import Logo from './Logo';
import { IconX, IconCopy, IconCheck, IconFolder, IconSettings, IconInfo } from './Icons';

const isMac = window.electronAPI?.platform === 'darwin';
const modKey = isMac ? '⌘' : 'Ctrl+';

const SHORTCUTS = [
  { keys: `${modKey}K`, label: 'Open Command Palette' },
  { keys: `${modKey}B`, label: 'Toggle Sidebar' },
  { keys: `${modKey},`, label: 'Open Settings' },
  { keys: `${modKey}1–4`, label: 'Switch Repository Tabs' },
  { keys: `${modKey}↵`, label: 'Commit Staged Changes' },
];

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <label className="flex items-start justify-between gap-3 py-2 cursor-pointer">
      <div className="min-w-0">
        <div className="text-xs font-medium text-text-main">{label}</div>
        {description && <div className="text-[11px] text-text-muted leading-snug">{description}</div>}
      </div>
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 shrink-0 h-3.5 w-3.5 rounded border-border-strong"
      />
    </label>
  );
}

const SettingsAboutModal = () => {
  const activeTab = useRepoStore((s) => s.settingsModalTab);
  const openSettingsModal = useRepoStore((s) => s.openSettingsModal);
  const closeSettingsModal = useRepoStore((s) => s.closeSettingsModal);
  const settings = useRepoStore((s) => s.settings);
  const addToast = useRepoStore((s) => s.addToast);
  const { updateSettings, getAppInfo, revealPath } = useStore();

  const dialogRef = useRef(null);
  const [appInfo, setAppInfo] = useState(null);
  const [copiedInfo, setCopiedInfo] = useState(false);
  const [branchDraft, setBranchDraft] = useState(settings.defaultBranch || 'main');

  useEffect(() => {
    setBranchDraft(settings.defaultBranch || 'main');
  }, [settings.defaultBranch]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (activeTab && !dialog.open) {
      dialog.showModal();
      getAppInfo().then((res) => {
        if (res?.success) setAppInfo(res.data);
      });
    } else if (!activeTab && dialog.open) {
      dialog.close();
    }
  }, [activeTab, getAppInfo]);

  const handleUpdate = async (partial) => {
    const res = await updateSettings(partial);
    if (!res?.success) {
      addToast(res?.error || 'Failed to save setting', 'error');
    }
  };

  const handleReset = async () => {
    const res = await updateSettings(DEFAULT_SETTINGS);
    if (res?.success) {
      addToast('Settings reset to defaults', 'info', 2000);
    } else {
      addToast(res?.error || 'Failed to reset settings', 'error');
    }
  };

  const handleCopyInfo = async () => {
    if (!appInfo) return;
    const text = [
      `${appInfo.name} v${appInfo.version}`,
      `Electron: ${appInfo.electron}`,
      `Chromium: ${appInfo.chrome}`,
      `Node.js: ${appInfo.node}`,
      `Platform: ${appInfo.platform} (${appInfo.arch})`,
    ].join('\n');
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedInfo(true);
      setTimeout(() => setCopiedInfo(false), 1500);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="gd-settings-title"
      onClose={() => {
        if (useRepoStore.getState().settingsModalTab) closeSettingsModal();
      }}
      className="gd-dialog w-[500px] max-h-[84vh]"
    >
      {/* Header with tab switch */}
      <div className="h-10 px-3 border-b border-border-main bg-bg-panel flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <h1 id="gd-settings-title" className="sr-only">
            {activeTab === 'about' ? 'About GitDock' : 'Settings'}
          </h1>
          <div className="flex items-center bg-bg-main border border-border-main rounded p-0.5">
            <button
              type="button"
              onClick={() => openSettingsModal('settings')}
              className={`px-2.5 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 transition-colors ${
                activeTab === 'settings' ? 'bg-bg-card text-text-main shadow-sm' : 'text-text-muted hover:text-text-main'
              }`}
            >
              <IconSettings className="w-3 h-3" />
              Settings
            </button>
            <button
              type="button"
              onClick={() => openSettingsModal('about')}
              className={`px-2.5 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 transition-colors ${
                activeTab === 'about' ? 'bg-bg-card text-text-main shadow-sm' : 'text-text-muted hover:text-text-main'
              }`}
            >
              <IconInfo className="w-3 h-3" />
              About
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={closeSettingsModal}
          className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-main"
          aria-label="Close dialog"
        >
          <IconX className="w-3.5 h-3.5" />
        </button>
      </div>

      {activeTab === 'settings' ? (
        <div className="flex flex-col min-h-0 flex-1">
          <div className="flex-1 overflow-y-auto px-4 py-3 divide-y divide-border-main/60">
            {/* Appearance & Polling */}
            <div className="pb-2.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-text-main">Theme</div>
                  <div className="text-[11px] text-text-muted">Interface color scheme</div>
                </div>
                <div className="flex items-center bg-bg-main border border-border-main rounded p-0.5">
                  {['dark', 'light'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleUpdate({ theme: mode })}
                      className={`px-2.5 py-0.5 rounded text-[11px] font-medium capitalize transition-colors ${
                        settings.theme === mode ? 'bg-primary text-white' : 'text-text-secondary hover:text-text-main'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-text-main">Auto-refresh status</div>
                  <div className="text-[11px] text-text-muted">Background poll interval while focused</div>
                </div>
                <select
                  value={settings.pollIntervalSec}
                  onChange={(e) => handleUpdate({ pollIntervalSec: Number(e.target.value) })}
                  aria-label="Auto-refresh interval"
                  className="h-7 px-2 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main focus:outline-none focus:border-primary"
                >
                  <option value={0}>Off</option>
                  <option value={5}>5s</option>
                  <option value={8}>8s</option>
                  <option value={15}>15s</option>
                  <option value={30}>30s</option>
                </select>
              </div>
            </div>

            {/* Git behavior */}
            <div className="py-1 divide-y divide-border-main/40">
              <ToggleRow
                label="Auto-fetch on repository open"
                description="Quietly runs git fetch when switching to a repo with a remote"
                checked={settings.autoFetch}
                onChange={(val) => handleUpdate({ autoFetch: val })}
              />
              <ToggleRow
                label="Prune stale remote branches on fetch"
                description="Passes --prune when fetching from origin"
                checked={settings.pruneOnFetch}
                onChange={(val) => handleUpdate({ pruneOnFetch: val })}
              />
              <ToggleRow
                label="Wrap long lines in diff viewer"
                description="Default line-wrap preference for code diffs"
                checked={settings.diffWrap}
                onChange={(val) => handleUpdate({ diffWrap: val })}
              />
              <ToggleRow
                label="Confirm before discarding changes"
                description="Ask before reverting modified files or deleting untracked files"
                checked={settings.confirmDiscard}
                onChange={(val) => handleUpdate({ confirmDiscard: val })}
              />
              {isMac && (
                <ToggleRow
                  label="Show repo name in menu bar"
                  description="Display active repository & branch beside the tray icon"
                  checked={settings.showTrayTitle}
                  onChange={(val) => handleUpdate({ showTrayTitle: val })}
                />
              )}
            </div>

            {/* Default branch */}
            <div className="pt-2.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-text-main">Default base branch</div>
                <div className="text-[11px] text-text-muted">Fallback target when opening PRs/MRs</div>
              </div>
              <input
                type="text"
                value={branchDraft}
                onChange={(e) => setBranchDraft(e.target.value)}
                onBlur={() => {
                  const trimmed = branchDraft.trim();
                  if (trimmed && trimmed !== settings.defaultBranch) {
                    handleUpdate({ defaultBranch: trimmed });
                  } else {
                    setBranchDraft(settings.defaultBranch || 'main');
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                aria-label="Default base branch"
                className="w-28 h-7 px-2 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="px-4 py-2 border-t border-border-main bg-bg-panel flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="text-[11px] text-text-muted hover:text-text-main transition-colors"
            >
              Reset defaults
            </button>
            <button
              type="button"
              onClick={closeSettingsModal}
              className="h-7 px-3 rounded bg-primary hover:bg-primary-hover text-white text-xs font-medium"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col min-h-0 flex-1">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Brand header */}
            <div className="flex items-center gap-3.5">
              <Logo size={52} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tracking-tight text-text-main">
                    {appInfo?.name || 'GitDock'}
                  </span>
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-primary-soft text-primary">
                    v{appInfo?.version || '1.0.0'}
                  </span>
                </div>
                <p className="text-xs text-text-muted mt-0.5">
                  {appInfo?.description || 'Compact, keyboard-first desktop Git client for developers.'}
                </p>
              </div>
            </div>

            {/* Runtime info grid */}
            <div className="bg-bg-main border border-border-main rounded-md divide-y divide-border-main/60 text-xs">
              {[
                ['Author', appInfo?.author || 'Araix Rand'],
                ['License', appInfo?.license || 'MIT'],
                ['Electron', appInfo?.electron || '—'],
                ['Chromium', appInfo?.chrome || '—'],
                ['Node.js', appInfo?.node || '—'],
                ['Platform', appInfo ? `${appInfo.platform} (${appInfo.arch})` : '—'],
              ].map(([label, value]) => (
                <div key={label} className="px-3 py-1.5 flex items-center justify-between gap-2">
                  <span className="text-text-muted">{label}</span>
                  <span className="font-mono text-text-secondary">{value}</span>
                </div>
              ))}
            </div>

            {/* Keyboard shortcuts */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted px-0.5">
                Keyboard Shortcuts
              </div>
              <div className="bg-bg-main border border-border-main rounded-md divide-y divide-border-main/60">
                {SHORTCUTS.map((s) => (
                  <div key={s.keys} className="px-3 py-1.5 flex items-center justify-between text-xs">
                    <span className="text-text-secondary">{s.label}</span>
                    <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-bg-card border border-border-main text-text-main">
                      {s.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>

            {/* Security note */}
            <p className="text-[11px] text-text-muted leading-relaxed">
              Access tokens are stored exclusively in your OS keychain via <code className="font-mono">keytar</code> and injected transiently during HTTPS Git operations — never written to <code className="font-mono">.git/config</code>.
            </p>
          </div>

          <div className="px-4 py-2 border-t border-border-main bg-bg-panel flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyInfo}
                disabled={!appInfo}
                className="h-7 px-2.5 rounded border border-border-main bg-bg-main hover:bg-bg-hover disabled:opacity-45 text-[11px] font-medium text-text-secondary hover:text-text-main flex items-center gap-1"
              >
                {copiedInfo ? <IconCheck className="w-3 h-3 text-success" /> : <IconCopy className="w-3 h-3" />}
                {copiedInfo ? 'Copied' : 'Copy Info'}
              </button>
              {appInfo?.userDataPath && (
                <button
                  type="button"
                  onClick={() => revealPath(appInfo.userDataPath)}
                  className="h-7 px-2.5 rounded border border-border-main bg-bg-main hover:bg-bg-hover text-[11px] font-medium text-text-secondary hover:text-text-main flex items-center gap-1"
                >
                  <IconFolder className="w-3 h-3" />
                  Config Folder
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={closeSettingsModal}
              className="h-7 px-3 rounded bg-primary hover:bg-primary-hover text-white text-xs font-medium"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
};

export default SettingsAboutModal;
