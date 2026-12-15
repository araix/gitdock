import React, { useState, useEffect, useMemo } from 'react';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';
import { IconBranch, IconGlobe, IconPlus, IconSearch, IconTrash, IconAlert } from './Icons';

const BranchSwitcher = () => {
  const currentRepo = useRepoStore((s) => s.currentRepo);
  const branches = useRepoStore((s) => s.branches);
  const addToast = useRepoStore((s) => s.addToast);
  const requestConfirm = useRepoStore((s) => s.requestConfirm);
  const { loadBranches, checkout, createBranch, deleteBranch } = useGit();

  const [newBranchName, setNewBranchName] = useState('');
  const [filter, setFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [busyBranch, setBusyBranch] = useState(null);

  useEffect(() => {
    if (currentRepo) {
      loadBranches();
    }
  }, [currentRepo?.path, loadBranches]);

  const filteredLocal = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = branches?.local || [];
    return q ? list.filter((b) => b.toLowerCase().includes(q)) : list;
  }, [branches?.local, filter]);

  const filteredRemote = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = branches?.remote || [];
    return q ? list.filter((b) => b.toLowerCase().includes(q)) : list;
  }, [branches?.remote, filter]);

  const handleCheckout = async (branch) => {
    setBusyBranch(branch);
    try {
      const res = await checkout(branch);
      if (res?.success) {
        addToast(`Switched to ${branch}`, 'success', 2000);
      } else {
        addToast(res?.error || `Failed to checkout ${branch}`, 'error');
      }
    } finally {
      setBusyBranch(null);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const trimmed = newBranchName.trim();
    if (!trimmed) return;

    setBusyBranch('__create__');
    try {
      const res = await createBranch(trimmed);
      if (res?.success) {
        setNewBranchName('');
        setShowCreate(false);
        addToast(`Created & switched to ${trimmed}`, 'success', 2200);
      } else {
        addToast(res?.error || 'Failed to create branch', 'error');
      }
    } finally {
      setBusyBranch(null);
    }
  };

  const handleDelete = async (branch) => {
    const confirmed = await requestConfirm({
      title: `Delete branch "${branch}"?`,
      message: 'This deletes the local branch reference. Git will refuse if it has unmerged commits.',
      confirmLabel: 'Delete Branch',
      danger: true,
    });
    if (!confirmed) return;

    setBusyBranch(branch);
    try {
      const res = await deleteBranch(branch, false);
      if (res?.success) {
        addToast(`Deleted branch ${branch}`, 'info', 2200);
      } else if (String(res?.error || '').toLowerCase().includes('not fully merged')) {
        const force = await requestConfirm({
          title: 'Branch is not fully merged',
          message: `"${branch}" has unmerged commits. Force-delete it anyway?`,
          confirmLabel: 'Force Delete',
          danger: true,
        });
        if (force) {
          const forceRes = await deleteBranch(branch, true);
          if (forceRes?.success) {
            addToast(`Force-deleted branch ${branch}`, 'info', 2200);
          } else {
            addToast(forceRes?.error || 'Force delete failed', 'error');
          }
        }
      } else {
        addToast(res?.error || 'Failed to delete branch', 'error');
      }
    } finally {
      setBusyBranch(null);
    }
  };

  if (!branches) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-text-muted gap-2">
        <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span>Loading branches…</span>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Compact toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-xs relative">
            <IconSearch className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter branches…"
              aria-label="Filter branches"
              className="w-full h-7 pl-8 pr-2 bg-bg-input border border-border-main rounded text-xs text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className={`h-7 px-3 rounded text-xs font-medium flex items-center gap-1.5 transition-colors ${
              showCreate
                ? 'bg-bg-card border border-border-main text-text-secondary hover:text-text-main'
                : 'bg-primary hover:bg-primary-hover text-white'
            }`}
          >
            <IconPlus className="w-3.5 h-3.5" />
            {showCreate ? 'Cancel' : 'New Branch'}
          </button>
        </div>

        {branches.detached && (
          <div className="px-3 py-2 rounded bg-warning/10 border border-warning/30 text-xs text-warning flex items-center gap-2">
            <IconAlert className="w-3.5 h-3.5 shrink-0" />
            <span>HEAD is detached. Checkout a branch or create a new branch to save commits.</span>
          </div>
        )}

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="flex items-center gap-2 p-2.5 bg-bg-card border border-border-strong rounded-md animate-in"
          >
            <IconBranch className="w-3.5 h-3.5 text-primary shrink-0" />
            <input
              autoFocus
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              placeholder="feature/compact-ui"
              aria-label="New branch name"
              className="flex-1 h-7 px-2 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={!newBranchName.trim() || busyBranch === '__create__'}
              className="h-7 px-3 bg-primary hover:bg-primary-hover disabled:opacity-45 text-white rounded text-xs font-medium transition-colors"
            >
              {busyBranch === '__create__' ? 'Creating…' : 'Create & Checkout'}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Local branches */}
          <section aria-label="Local branches" className="bg-bg-card border border-border-main rounded-md overflow-hidden">
            <div className="px-3 py-1.5 border-b border-border-main bg-bg-panel flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Local</span>
              <span className="text-[10px] font-mono text-text-muted">{filteredLocal.length}</span>
            </div>
            <div className="divide-y divide-border-main/60">
              {filteredLocal.length === 0 ? (
                <div className="px-3 py-4 text-xs text-text-muted text-center">No matching local branches</div>
              ) : (
                filteredLocal.map((branch) => {
                  const isCurrent = branch === branches.current && !branches.detached;
                  return (
                    <div
                      key={branch}
                      className={`group flex items-center justify-between gap-2 px-3 py-1.5 text-xs transition-colors ${
                        isCurrent ? 'bg-primary-soft/60' : 'hover:bg-bg-hover/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${isCurrent ? 'bg-primary' : 'bg-border-strong'}`}
                        />
                        <span className={`font-mono truncate ${isCurrent ? 'text-text-main font-semibold' : 'text-text-secondary'}`}>
                          {branch}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-mono uppercase px-1 rounded bg-primary-soft text-primary shrink-0">
                            HEAD
                          </span>
                        )}
                      </div>

                      {!isCurrent && (
                        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          <button
                            type="button"
                            disabled={Boolean(busyBranch)}
                            onClick={() => handleCheckout(branch)}
                            className="px-2 py-0.5 rounded text-[11px] font-medium text-primary hover:bg-primary-soft transition-colors"
                          >
                            {busyBranch === branch ? '…' : 'Checkout'}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyBranch)}
                            onClick={() => handleDelete(branch)}
                            className="p-1 rounded text-text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                            title={`Delete ${branch}`}
                            aria-label={`Delete branch ${branch}`}
                          >
                            <IconTrash className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Remote branches */}
          <section aria-label="Remote branches" className="bg-bg-card border border-border-main rounded-md overflow-hidden">
            <div className="px-3 py-1.5 border-b border-border-main bg-bg-panel flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Remote</span>
              <span className="text-[10px] font-mono text-text-muted">{filteredRemote.length}</span>
            </div>
            <div className="divide-y divide-border-main/60">
              {filteredRemote.length === 0 ? (
                <div className="px-3 py-4 text-xs text-text-muted text-center">
                  {branches.remote.length === 0 ? 'No remote branches fetched' : 'No matching remote branches'}
                </div>
              ) : (
                filteredRemote.map((branch) => (
                  <div
                    key={branch}
                    className="group flex items-center justify-between gap-2 px-3 py-1.5 text-xs hover:bg-bg-hover/60 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <IconGlobe className="w-3 h-3 text-text-muted shrink-0" />
                      <span className="font-mono text-text-secondary truncate">{branch}</span>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(busyBranch)}
                      onClick={() => handleCheckout(branch)}
                      className="px-2 py-0.5 rounded text-[11px] font-medium text-primary hover:bg-primary-soft opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0"
                    >
                      {busyBranch === branch ? '…' : 'Track'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default BranchSwitcher;
