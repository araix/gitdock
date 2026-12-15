import { create } from 'zustand';

let toastCounter = 0;

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'dark';
}

export const DEFAULT_SETTINGS = {
  theme: 'dark',
  defaultBranch: 'main',
  pollIntervalSec: 8,
  autoFetch: false,
  pruneOnFetch: true,
  diffWrap: false,
  confirmDiscard: true,
  showTrayTitle: true,
};

const useRepoStore = create((set, get) => ({
  currentRepo: null,
  status: null,
  branches: null,
  recentFolders: [],
  accounts: [],
  settings: DEFAULT_SETTINGS,
  remoteOrigin: null,
  activeTab: 'commit',
  sidebarCollapsed: false,
  showAccountsModal: false,
  showCommandPalette: false,
  settingsModalTab: null, // null | 'settings' | 'about'
  ignoreModalTarget: null, // null | { mode: 'manage' } | { mode: 'mark', file: { path, status, staged } }
  selectedDiff: null, // { path, status, staged }
  lastSyncedAt: null,
  theme: getInitialTheme(),
  toasts: [],
  confirmState: null, // { title, message, confirmLabel, cancelLabel, danger, resolve }

  setCurrentRepo: (repo) => {
    const current = get().currentRepo;
    if (repo === null) {
      set({
        currentRepo: null,
        status: null,
        branches: null,
        remoteOrigin: null,
        selectedDiff: null,
        lastSyncedAt: null,
      });
      return;
    }
    if (current?.path === repo?.path) {
      if (current.name !== repo.name) {
        set({ currentRepo: repo });
      }
      return;
    }
    // Reset repo-scoped state atomically when switching projects
    set({
      currentRepo: repo,
      status: null,
      branches: null,
      remoteOrigin: null,
      selectedDiff: null,
      ignoreModalTarget: null,
    });
  },

  setStatus: (status) => set({ status, lastSyncedAt: status ? Date.now() : get().lastSyncedAt }),
  setBranches: (branches) => set({ branches }),
  setRecentFolders: (folders) => set({ recentFolders: Array.isArray(folders) ? folders : [] }),
  setAccounts: (accounts) => set({ accounts: Array.isArray(accounts) ? accounts : [] }),
  setSettings: (settings) => set({ settings: { ...DEFAULT_SETTINGS, ...(settings || {}) } }),
  setRemoteOrigin: (remoteOrigin) => set({ remoteOrigin }),
  setActiveTab: (activeTab) => set({ activeTab }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setShowAccountsModal: (show) => set({ showAccountsModal: Boolean(show) }),
  setShowCommandPalette: (show) => set({ showCommandPalette: Boolean(show) }),
  toggleCommandPalette: () => set((s) => ({ showCommandPalette: !s.showCommandPalette })),
  openSettingsModal: (tab = 'settings') => set({ settingsModalTab: tab }),
  closeSettingsModal: () => set({ settingsModalTab: null }),
  openIgnoreModal: (target) => set({ ignoreModalTarget: target || { mode: 'manage' } }),
  closeIgnoreModal: () => set({ ignoreModalTarget: null }),
  setSelectedDiff: (selectedDiff) => set({ selectedDiff }),

  setTheme: (theme) => {
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Ignore storage errors
    }
    set({ theme });
  },

  addToast: (message, type = 'info', duration = 4500) => {
    const id = ++toastCounter;
    const text = typeof message === 'string' ? message : String(message || 'Notice');
    set((s) => ({
      toasts: [...s.toasts.slice(-4), { id, message: text, type }],
    }));
    if (duration > 0) {
      setTimeout(() => {
        get().dismissToast(id);
      }, type === 'error' ? Math.max(duration, 6500) : duration);
    }
    return id;
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  requestConfirm: ({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false }) =>
    new Promise((resolve) => {
      set({
        confirmState: { title, message, confirmLabel, cancelLabel, danger, resolve },
      });
    }),

  resolveConfirm: (accepted) => {
    const state = get().confirmState;
    set({ confirmState: null });
    state?.resolve?.(Boolean(accepted));
  },
}));

export default useRepoStore;
