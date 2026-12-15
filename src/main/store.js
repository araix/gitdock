import Store from 'electron-store';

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

const store = new Store({
  name: 'gitdock',
  defaults: {
    recentFolders: [],
    accounts: [],
    settings: DEFAULT_SETTINGS,
    windowBounds: {
      width: 1080,
      height: 700,
    },
  },
});

export default store;
