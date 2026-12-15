import { useCallback } from 'react';
import useRepoStore from '../store/repoStore';

const useGit = () => {
  const { setCurrentRepo, setStatus, setBranches } = useRepoStore();

  const setRepo = useCallback(async (repoPath) => {
    const result = await window.electronAPI.git.setRepo(repoPath);
    if (result.success) {
      setCurrentRepo({ path: repoPath, name: repoPath.split('/').pop() });
      // Load initial status
      await loadStatus();
    }
    return result;
  }, [setCurrentRepo]);

  const loadStatus = useCallback(async () => {
    const result = await window.electronAPI.git.status();
    if (result.success) {
      setStatus(result.data);
    }
    return result;
  }, [setStatus]);

  const stage = useCallback(async (files) => {
    const result = await window.electronAPI.git.stage(files);
    if (result.success) {
      await loadStatus(); // Refresh status
    }
    return result;
  }, [loadStatus]);

  const unstage = useCallback(async (files) => {
    const result = await window.electronAPI.git.unstage(files);
    if (result.success) {
      await loadStatus();
    }
    return result;
  }, []);

  const commit = useCallback(async (message) => {
    const result = await window.electronAPI.git.commit(message);
    if (result.success) {
      await loadStatus();
    }
    return result;
  }, []);

  const pull = useCallback(async () => {
    const result = await window.electronAPI.git.pull();
    if (result.success) {
      await loadStatus();
    }
    return result;
  }, []);

  const push = useCallback(async () => {
    const result = await window.electronAPI.git.push();
    if (result.success) {
      await loadStatus();
    }
    return result;
  }, []);

  const fetch = useCallback(async () => {
    const result = await window.electronAPI.git.fetch();
    if (result.success) {
      await loadStatus();
    }
    return result;
  }, []);

  const loadBranches = useCallback(async () => {
    const result = await window.electronAPI.git.branches();
    if (result.success) {
      setBranches(result.data);
    }
    return result;
  }, [setBranches]);

  const checkout = useCallback(async (branch) => {
    const result = await window.electronAPI.git.checkout(branch);
    if (result.success) {
      await loadStatus();
      await loadBranches();
    }
    return result;
  }, []);

  const createBranch = useCallback(async (name) => {
    const result = await window.electronAPI.git.createBranch(name);
    if (result.success) {
      await loadBranches();
    }
    return result;
  }, []);

  const deleteBranch = useCallback(async (name) => {
    const result = await window.electronAPI.git.deleteBranch(name);
    if (result.success) {
      await loadBranches();
    }
    return result;
  }, []);

  const log = useCallback(async (limit = 20) => {
    return await window.electronAPI.git.log(limit);
  }, []);

  const diff = useCallback(async (file) => {
    return await window.electronAPI.git.diff(file);
  }, []);

  const getRemoteOrigin = useCallback(async () => {
    return await window.electronAPI.git.getRemoteOrigin();
  }, []);

  return {
    setRepo,
    loadStatus,
    stage,
    unstage,
    commit,
    pull,
    push,
    fetch,
    loadBranches,
    checkout,
    createBranch,
    deleteBranch,
    log,
    diff,
    getRemoteOrigin,
  };
};

export default useGit;