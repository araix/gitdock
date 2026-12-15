import { useCallback } from 'react';
import useRepoStore from '../store/repoStore';

const useStore = () => {
  const { setRecentFolders } = useRepoStore();

  const get = useCallback(async (key) => {
    return await window.electronAPI.store.get(key);
  }, []);

  const set = useCallback(async (key, value) => {
    return await window.electronAPI.store.set(key, value);
  }, []);

  const loadRecentFolders = useCallback(async () => {
    const result = await window.electronAPI.folders.getRecent();
    if (result.success) {
      setRecentFolders(result.data);
    }
    return result;
  }, [setRecentFolders]);

  const removeProject = useCallback(async (path) => {
    const result = await window.electronAPI.folders.remove(path);
    if (result.success) {
      await loadRecentFolders();
    }
    return result;
  }, [loadRecentFolders]);

  const renameProject = useCallback(async (path, newName) => {
    const result = await window.electronAPI.folders.rename(path, newName);
    if (result.success) {
      await loadRecentFolders();
    }
    return result;
  }, [loadRecentFolders]);

  return {
    get,
    set,
    loadRecentFolders,
    removeProject,
    renameProject,
  };
};

export default useStore;