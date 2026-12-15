import Store from 'electron-store';

const store = new Store({
  name: 'gitdock',
  defaults: {
    recentFolders: [],
    accounts: [],
    settings: {
      theme: 'dark',
      defaultBranch: 'main',
      autoFetch: true,
    },
  },
});

export default store;