import { useCallback } from 'react';
import useRepoStore from '../store/repoStore';

const api = () => window.electronAPI;

const useStore = () => {
  const setRecentFolders = useRepoStore((s) => s.setRecentFolders);
  const setAccounts = useRepoStore((s) => s.setAccounts);
  const setSettings = useRepoStore((s) => s.setSettings);
  const setTheme = useRepoStore((s) => s.setTheme);

  const loadRecentFolders = useCallback(async () => {
    const result = await api().folders.getRecent();
    if (result?.success) {
      setRecentFolders(result.data);
    }
    return result;
  }, [setRecentFolders]);

  const loadAccounts = useCallback(async () => {
    const result = await api().accounts.get();
    if (result?.success) {
      setAccounts(result.data);
    }
    return result;
  }, [setAccounts]);

  const loadSettings = useCallback(async () => {
    const result = await api().settings.get();
    if (result?.success && result.data) {
      setSettings(result.data);
      if (result.data.theme === 'dark' || result.data.theme === 'light') {
        setTheme(result.data.theme);
      }
    }
    return result;
  }, [setSettings, setTheme]);

  const updateSettings = useCallback(async (partial) => {
    const result = await api().settings.update(partial);
    if (result?.success && result.data) {
      setSettings(result.data);
      if (partial.theme === 'dark' || partial.theme === 'light') {
        setTheme(partial.theme);
      }
    }
    return result;
  }, [setSettings, setTheme]);

  const getAppInfo = useCallback(async () => {
    return await api().app.getInfo();
  }, []);

  const removeProject = useCallback(async (folderPath) => {
    const result = await api().folders.remove(folderPath);
    if (result?.success) {
      await loadRecentFolders();
    }
    return result;
  }, [loadRecentFolders]);

  const renameProject = useCallback(async (folderPath, newName) => {
    const result = await api().folders.rename(folderPath, newName);
    if (result?.success) {
      await loadRecentFolders();
    }
    return result;
  }, [loadRecentFolders]);

  const setupAccount = useCallback(async (folderPath, account, remoteUrl) => {
    const result = await api().folders.setupAccount(folderPath, account, remoteUrl);
    if (result?.success) {
      await loadRecentFolders();
    }
    return result;
  }, [loadRecentFolders]);

  const unlinkAccount = useCallback(async (folderPath) => {
    const result = await api().folders.unlinkAccount(folderPath);
    if (result?.success) {
      await loadRecentFolders();
    }
    return result;
  }, [loadRecentFolders]);

  const openExternal = useCallback(async (url) => {
    return await api().shell.openExternal(url);
  }, []);

  const revealPath = useCallback(async (targetPath) => {
    return await api().shell.revealPath(targetPath);
  }, []);

  return {
    loadRecentFolders,
    loadAccounts,
    loadSettings,
    updateSettings,
    getAppInfo,
    removeProject,
    renameProject,
    setupAccount,
    unlinkAccount,
    openExternal,
    revealPath,
  };
};

export default useStore;
