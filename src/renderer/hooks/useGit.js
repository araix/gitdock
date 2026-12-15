import { useCallback } from 'react';
import useRepoStore from '../store/repoStore';
import { getBasename } from '../utils/helpers';

const api = () => window.electronAPI;

const useGit = () => {
  const setCurrentRepo = useRepoStore((s) => s.setCurrentRepo);
  const setStatus = useRepoStore((s) => s.setStatus);
  const setBranches = useRepoStore((s) => s.setBranches);
  const setRemoteOrigin = useRepoStore((s) => s.setRemoteOrigin);

  const loadStatus = useCallback(async () => {
    const res = await api().git.status();
    if (res?.success) {
      setStatus(res.data);
    }
    return res;
  }, [setStatus]);

  const loadBranches = useCallback(async () => {
    const res = await api().git.branches();
    if (res?.success) {
      setBranches(res.data);
    }
    return res;
  }, [setBranches]);

  const getRemoteOrigin = useCallback(async (repoPath) => {
    return await api().git.getRemoteOrigin(repoPath);
  }, []);

  const refreshAll = useCallback(async () => {
    const [statusRes, branchRes, remoteRes] = await Promise.all([
      api().git.status(),
      api().git.branches(),
      api().git.getRemoteOrigin(),
    ]);
    if (statusRes?.success) setStatus(statusRes.data);
    if (branchRes?.success) setBranches(branchRes.data);
    if (remoteRes?.success) setRemoteOrigin(remoteRes.data || null);
    return statusRes;
  }, [setStatus, setBranches, setRemoteOrigin]);

  const setRepo = useCallback(async (repoPath) => {
    const res = await api().git.setRepo(repoPath);
    if (res?.success) {
      setCurrentRepo({ path: repoPath, name: getBasename(repoPath) });
      const [statusRes, branchRes, remoteRes] = await Promise.all([
        api().git.status(),
        api().git.branches(),
        api().git.getRemoteOrigin(repoPath),
      ]);
      // Guard against stale async switch
      if (useRepoStore.getState().currentRepo?.path === repoPath) {
        if (statusRes?.success) setStatus(statusRes.data);
        if (branchRes?.success) setBranches(branchRes.data);
        if (remoteRes?.success) setRemoteOrigin(remoteRes.data || null);
      }
      return statusRes?.success ? statusRes : res;
    }
    return res;
  }, [setCurrentRepo, setStatus, setBranches, setRemoteOrigin]);

  const stage = useCallback(async (files) => {
    const res = await api().git.stage(files);
    if (res?.success) await loadStatus();
    return res;
  }, [loadStatus]);

  const unstage = useCallback(async (files) => {
    const res = await api().git.unstage(files);
    if (res?.success) await loadStatus();
    return res;
  }, [loadStatus]);

  const discard = useCallback(async (files) => {
    const res = await api().git.discard(files);
    if (res?.success) await loadStatus();
    return res;
  }, [loadStatus]);

  const commit = useCallback(async (message, options) => {
    const res = await api().git.commit(message, options);
    if (res?.success) {
      await Promise.all([loadStatus(), loadBranches()]);
    }
    return res;
  }, [loadStatus, loadBranches]);

  const pull = useCallback(async () => {
    const res = await api().git.pull();
    if (res?.success) {
      await Promise.all([loadStatus(), loadBranches()]);
    }
    return res;
  }, [loadStatus, loadBranches]);

  const push = useCallback(async (options) => {
    const res = await api().git.push(options);
    if (res?.success) {
      await Promise.all([loadStatus(), loadBranches()]);
    }
    return res;
  }, [loadStatus, loadBranches]);

  const fetch = useCallback(async (options) => {
    const res = await api().git.fetch(options);
    if (res?.success) {
      await Promise.all([loadStatus(), loadBranches()]);
    }
    return res;
  }, [loadStatus, loadBranches]);

  const checkout = useCallback(async (branch) => {
    const res = await api().git.checkout(branch);
    if (res?.success) {
      await Promise.all([loadStatus(), loadBranches()]);
    }
    return res;
  }, [loadStatus, loadBranches]);

  const createBranch = useCallback(async (name) => {
    const res = await api().git.createBranch(name);
    if (res?.success) {
      await Promise.all([loadStatus(), loadBranches()]);
    }
    return res;
  }, [loadStatus, loadBranches]);

  const deleteBranch = useCallback(async (name, force = false) => {
    const res = await api().git.deleteBranch(name, force);
    if (res?.success) {
      await loadBranches();
    }
    return res;
  }, [loadBranches]);

  const log = useCallback(async (limit = 50) => {
    return await api().git.log(limit);
  }, []);

  const showCommit = useCallback(async (hash) => {
    return await api().git.showCommit(hash);
  }, []);

  const diff = useCallback(async (file, options) => {
    return await api().git.diff(file, options);
  }, []);

  const readGitignore = useCallback(async () => {
    return await api().git.readGitignore();
  }, []);

  const addToGitignore = useCallback(async (patterns, options) => {
    const res = await api().git.addToGitignore(patterns, options);
    if (res?.success) {
      await loadStatus();
    }
    return res;
  }, [loadStatus]);

  const removeFromGitignore = useCallback(async (pattern) => {
    const res = await api().git.removeFromGitignore(pattern);
    if (res?.success) {
      await loadStatus();
    }
    return res;
  }, [loadStatus]);

  return {
    setRepo,
    loadStatus,
    loadBranches,
    refreshAll,
    stage,
    unstage,
    discard,
    commit,
    pull,
    push,
    fetch,
    checkout,
    createBranch,
    deleteBranch,
    log,
    showCommit,
    diff,
    readGitignore,
    addToGitignore,
    removeFromGitignore,
    getRemoteOrigin,
  };
};

export default useGit;
