import { create } from 'zustand';

const useRepoStore = create((set, get) => ({
  currentRepo: null,
  status: null,
  branches: null,
  recentFolders: [],
  accounts: [],
  showAccountsModal: false,

  setCurrentRepo: (repo) => set({ currentRepo: repo }),
  setStatus: (status) => set({ status }),
  setBranches: (branches) => set({ branches }),
  setRecentFolders: (folders) => set({ recentFolders: folders }),
  setAccounts: (accounts) => set({ accounts }),
  setShowAccountsModal: (show) => set({ showAccountsModal: show }),

  // Computed
  isDirty: () => {
    const status = get().status;
    return status && (status.staged.length > 0 || status.unstaged.length > 0 || status.untracked.length > 0);
  },

  aheadBehind: () => {
    const status = get().status;
    return status ? { ahead: status.ahead, behind: status.behind } : { ahead: 0, behind: 0 };
  },
}));

export default useRepoStore;