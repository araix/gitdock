import React, { useState, useEffect, useRef } from 'react';
import useRepoStore from '../store/repoStore';
import useStore from '../hooks/useStore';
import useGit from '../hooks/useGit';
import { IconX, IconAlert } from './Icons';

const AssignAccountModal = ({ project, onClose }) => {
  const accounts = useRepoStore((s) => s.accounts);
  const currentRepo = useRepoStore((s) => s.currentRepo);
  const setRemoteOrigin = useRepoStore((s) => s.setRemoteOrigin);
  const setShowAccountsModal = useRepoStore((s) => s.setShowAccountsModal);
  const addToast = useRepoStore((s) => s.addToast);

  const { setupAccount, unlinkAccount } = useStore();
  const { getRemoteOrigin } = useGit();

  const dialogRef = useRef(null);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      // Query the TARGET project's remote URL (not blindly currentRepo!)
      const res = await getRemoteOrigin(project.path);
      if (active && res?.success && res.data) {
        setRemoteUrl(res.data);
      }

      if (!active) return;
      const assignedId = project.assignedAccount?.id;
      if (assignedId && accounts.some((a) => a.id === assignedId)) {
        setSelectedAccountId(assignedId);
      } else if (accounts.length > 0) {
        setSelectedAccountId(accounts[0].id);
      } else {
        setSelectedAccountId('');
      }
    };
    init();
    return () => { active = false; };
  }, [accounts, project.path, project.assignedAccount?.id, getRemoteOrigin]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const account = accounts.find((a) => a.id === selectedAccountId);
    if (!account) {
      setError('Select an account first.');
      return;
    }
    if (!remoteUrl.trim()) {
      setError('Remote repository URL is required.');
      return;
    }

    setSaving(true);
    try {
      const result = await setupAccount(project.path, account, remoteUrl.trim());
      if (result?.success) {
        if (currentRepo?.path === project.path && result.data?.cleanRemoteUrl) {
          setRemoteOrigin(result.data.cleanRemoteUrl);
        }
        addToast(`Assigned ${account.displayName} to ${project.name}`, 'success', 2500);
        onClose();
      } else {
        setError(result?.error || 'Failed to assign account');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUnlink = async () => {
    setSaving(true);
    try {
      const res = await unlinkAccount(project.path);
      if (res?.success) {
        addToast(`Unlinked account from ${project.name}`, 'info', 2200);
        onClose();
      } else {
        setError(res?.error || 'Failed to unlink account');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="gd-assign-title"
      onClose={onClose}
      className="gd-dialog w-[420px]"
    >
      <div className="h-10 px-4 border-b border-border-main bg-bg-panel flex items-center justify-between">
        <h1 id="gd-assign-title" className="text-xs font-semibold text-text-main">
          Assign Account — <span className="font-mono text-primary">{project.name}</span>
        </h1>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-main"
          aria-label="Close assign account dialog"
        >
          <IconX className="w-3.5 h-3.5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-3">
        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Account
          </label>
          {accounts.length === 0 ? (
            <div className="p-2.5 rounded bg-warning/10 border border-warning/30 flex items-center justify-between gap-2 text-xs text-warning">
              <span>No accounts configured.</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setShowAccountsModal(true);
                }}
                className="px-2 py-0.5 rounded bg-warning/20 hover:bg-warning/30 text-[11px] font-medium shrink-0"
              >
                Add Account
              </button>
            </div>
          ) : (
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              required
              className="w-full h-8 px-2.5 bg-bg-input border border-border-main rounded text-xs text-text-main focus:outline-none focus:border-primary"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.displayName} ({account.platform} · {account.username})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Remote URL (HTTPS or SSH)
          </label>
          <input
            type="text"
            value={remoteUrl}
            onChange={(e) => setRemoteUrl(e.target.value)}
            placeholder="https://github.com/user/repo.git or git@github.com:user/repo.git"
            required
            className="w-full h-8 px-2.5 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
          />
          <p className="text-[10px] text-text-muted">
            Tokens stay in your OS keychain and are injected only during fetch/pull/push — never saved in <code className="font-mono">.git/config</code>.
          </p>
        </div>

        {error && (
          <div className="px-2.5 py-1.5 rounded bg-danger/10 border border-danger/30 text-[11px] text-danger flex items-center gap-1.5">
            <IconAlert className="w-3 h-3 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-main">
          {project.assignedAccount && (
            <button
              type="button"
              disabled={saving}
              onClick={handleUnlink}
              className="mr-auto h-7 px-2.5 rounded text-xs text-danger hover:bg-danger/10 transition-colors"
            >
              Unlink
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-7 px-3 rounded border border-border-main bg-bg-main hover:bg-bg-hover text-xs text-text-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || accounts.length === 0 || !selectedAccountId}
            className="h-7 px-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-45 text-white text-xs font-medium transition-colors"
          >
            {saving ? 'Configuring…' : 'Assign Account'}
          </button>
        </div>
      </form>
    </dialog>
  );
};

export default AssignAccountModal;
