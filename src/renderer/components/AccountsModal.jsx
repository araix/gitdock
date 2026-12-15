import React, { useState, useEffect, useRef } from 'react';
import useRepoStore from '../store/repoStore';
import useStore from '../hooks/useStore';
import { IconX, IconPlus, IconTrash, IconCheck, IconAlert } from './Icons';

const PLATFORMS = [
  { value: 'github', label: 'GitHub', placeholder: 'ghp_xxxxxxxxxxxx' },
  { value: 'gitlab', label: 'GitLab', placeholder: 'glpat-xxxxxxxxxxxx' },
  { value: 'bitbucket', label: 'Bitbucket', placeholder: 'Access token' },
  { value: 'custom', label: 'Custom', placeholder: 'Personal access token' },
];

const EMPTY_FORM = {
  platform: 'github',
  username: '',
  displayName: '',
  email: '',
  token: '',
  baseUrl: '',
};

function AccountsModal() {
  const showAccountsModal = useRepoStore((s) => s.showAccountsModal);
  const setShowAccountsModal = useRepoStore((s) => s.setShowAccountsModal);
  const accounts = useRepoStore((s) => s.accounts);
  const addToast = useRepoStore((s) => s.addToast);
  const requestConfirm = useRepoStore((s) => s.requestConfirm);
  const { loadAccounts, loadRecentFolders } = useStore();

  const dialogRef = useRef(null);
  const [editingAccount, setEditingAccount] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'err', text }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (showAccountsModal && !dialog.open) {
      loadAccounts();
      setFeedback(null);
      dialog.showModal();
    } else if (!showAccountsModal && dialog.open) {
      dialog.close();
    }
  }, [showAccountsModal, loadAccounts]);

  const closeModal = () => {
    setShowAccountsModal(false);
    setEditingAccount(null);
    setFormData(EMPTY_FORM);
    setFeedback(null);
  };

  const handleEdit = (account) => {
    setEditingAccount(account);
    setFeedback(null);
    setFormData({
      platform: account.platform || 'github',
      username: account.username || '',
      displayName: account.displayName || '',
      email: account.email || '',
      token: '',
      baseUrl: account.baseUrl || '',
    });
  };

  const startNew = () => {
    setEditingAccount(null);
    setFormData(EMPTY_FORM);
    setFeedback(null);
  };

  const handleTest = async () => {
    if (!formData.token.trim()) {
      setFeedback({ type: 'err', text: 'Enter a token to test connection.' });
      return;
    }
    setTesting(true);
    setFeedback(null);
    try {
      const res = await window.electronAPI.accounts.validate(
        formData.platform,
        formData.token.trim(),
        formData.baseUrl.trim() || null
      );
      if (res?.success && res.data?.valid) {
        const user = res.data.detectedUser;
        if (user) {
          setFormData((prev) => ({
            ...prev,
            username: prev.username || user.username || '',
            displayName: prev.displayName || user.displayName || user.username || '',
            email: prev.email || user.email || '',
          }));
        }
        setFeedback({
          type: 'ok',
          text: user?.username ? `Authenticated as ${user.username}` : 'Token verified',
        });
      } else {
        setFeedback({
          type: 'err',
          text: res?.data?.error || res?.error || 'Token validation failed',
        });
      }
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const account = {
        id: editingAccount ? editingAccount.id : `${formData.platform}-${Date.now()}`,
        platform: formData.platform,
        username: formData.username.trim(),
        displayName: formData.displayName.trim() || formData.username.trim(),
        email: formData.email.trim() || undefined,
        baseUrl: formData.baseUrl.trim() || undefined,
      };

      const res = await window.electronAPI.accounts.save(account, formData.token.trim());
      if (res?.success) {
        await loadAccounts();
        addToast(editingAccount ? 'Account updated' : 'Account connected', 'success', 2200);
        setEditingAccount(null);
        setFormData(EMPTY_FORM);
        setFeedback({ type: 'ok', text: 'Saved securely in OS keychain.' });
      } else {
        setFeedback({ type: 'err', text: res?.error || 'Failed to save account' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (account) => {
    const ok = await requestConfirm({
      title: `Remove "${account.displayName}"?`,
      message: 'Its access token will be deleted from your OS keychain and unlinked from any repositories.',
      confirmLabel: 'Remove Account',
      danger: true,
    });
    if (!ok) return;

    const res = await window.electronAPI.accounts.delete(account.id);
    if (res?.success) {
      await Promise.all([loadAccounts(), loadRecentFolders()]);
      if (editingAccount?.id === account.id) startNew();
      addToast('Account removed', 'info', 2200);
    } else {
      setFeedback({ type: 'err', text: res?.error || 'Failed to delete account' });
    }
  };

  const currentPlatformMeta = PLATFORMS.find((p) => p.value === formData.platform) || PLATFORMS[0];

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="gd-accounts-title"
      onClose={() => {
        if (useRepoStore.getState().showAccountsModal) closeModal();
      }}
      className="gd-dialog w-[660px] h-[460px]"
    >
      <div className="flex h-full min-h-0">
        {/* Left accounts list */}
        <div className="w-52 shrink-0 bg-bg-sidebar border-r border-border-main flex flex-col">
          <div className="h-10 px-3 border-b border-border-main flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Accounts ({accounts.length})
            </span>
            <button
              type="button"
              onClick={startNew}
              className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-main"
              title="Add new account"
              aria-label="Add new account"
            >
              <IconPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
            {accounts.length === 0 ? (
              <div className="px-2 py-6 text-center text-[11px] text-text-muted">No accounts connected</div>
            ) : (
              accounts.map((acc) => {
                const active = editingAccount?.id === acc.id;
                return (
                  <div
                    key={acc.id}
                    className={`group flex items-center gap-1 rounded px-2 py-1.5 transition-colors ${
                      active ? 'bg-primary-soft text-text-main' : 'hover:bg-bg-hover text-text-secondary'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleEdit(acc)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div className="text-xs font-medium truncate text-text-main">{acc.displayName}</div>
                      <div className="text-[10px] font-mono text-text-muted truncate">
                        {acc.platform} · {acc.username}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(acc)}
                      className="p-1 rounded text-text-muted hover:text-danger hover:bg-danger/10 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 shrink-0"
                      title="Delete account"
                      aria-label={`Delete ${acc.displayName}`}
                    >
                      <IconTrash className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right form */}
        <div className="flex-1 min-w-0 flex flex-col bg-bg-card">
          <div className="h-10 px-4 border-b border-border-main flex items-center justify-between shrink-0">
            <h1 id="gd-accounts-title" className="text-xs font-semibold text-text-main">
              {editingAccount ? 'Edit Account' : 'Connect Git Account'}
            </h1>
            <button
              type="button"
              onClick={closeModal}
              className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-main"
              aria-label="Close accounts dialog"
            >
              <IconX className="w-3.5 h-3.5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-3">
            {/* Platform picker */}
            <div className="grid grid-cols-4 gap-1.5">
              {PLATFORMS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, platform: p.value }))}
                  className={`h-8 rounded border text-[11px] font-medium transition-colors ${
                    formData.platform === p.value
                      ? 'bg-primary-soft border-primary text-primary'
                      : 'bg-bg-main border-border-main text-text-secondary hover:bg-bg-hover'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Personal Access Token
              </label>
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={formData.token}
                  onChange={(e) => setFormData((prev) => ({ ...prev, token: e.target.value }))}
                  placeholder={editingAccount ? 'Leave blank to keep existing token' : currentPlatformMeta.placeholder}
                  required={!editingAccount}
                  className="flex-1 h-8 px-2.5 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={handleTest}
                  disabled={testing || !formData.token.trim()}
                  className="h-8 px-2.5 rounded border border-border-main bg-bg-main hover:bg-bg-hover disabled:opacity-45 text-xs font-medium text-text-main shrink-0 transition-colors"
                >
                  {testing ? 'Testing…' : 'Test'}
                </button>
              </div>
              <p className="text-[10px] text-text-muted">
                Stored securely in your OS keychain — never written to git config or plain files.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.displayName}
                  onChange={(e) => setFormData((prev) => ({ ...prev, displayName: e.target.value }))}
                  placeholder="Work GitHub"
                  className="w-full h-8 px-2.5 bg-bg-input border border-border-main rounded text-xs text-text-main focus:outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={formData.username}
                  onChange={(e) => setFormData((prev) => ({ ...prev, username: e.target.value }))}
                  placeholder="octocat"
                  className="w-full h-8 px-2.5 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  Commit Email (optional)
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="noreply fallback if blank"
                  className="w-full h-8 px-2.5 bg-bg-input border border-border-main rounded text-xs text-text-main focus:outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  Base URL {formData.platform === 'custom' ? '(required)' : '(self-hosted)'}
                </label>
                <input
                  type="url"
                  required={formData.platform === 'custom'}
                  value={formData.baseUrl}
                  onChange={(e) => setFormData((prev) => ({ ...prev, baseUrl: e.target.value }))}
                  placeholder="https://git.company.com"
                  className="w-full h-8 px-2.5 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            {feedback && (
              <div
                className={`px-2.5 py-1.5 rounded border text-[11px] flex items-center gap-1.5 ${
                  feedback.type === 'ok'
                    ? 'bg-success/10 border-success/30 text-success'
                    : 'bg-danger/10 border-danger/30 text-danger'
                }`}
              >
                {feedback.type === 'ok' ? <IconCheck className="w-3 h-3 shrink-0" /> : <IconAlert className="w-3 h-3 shrink-0" />}
                <span className="break-words">{feedback.text}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-main">
              {editingAccount && (
                <button
                  type="button"
                  onClick={startNew}
                  className="mr-auto h-8 px-3 rounded border border-border-main bg-bg-main hover:bg-bg-hover text-xs text-text-secondary"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="h-8 px-4 rounded bg-primary hover:bg-primary-hover disabled:opacity-45 text-white text-xs font-medium transition-colors"
              >
                {saving ? 'Saving…' : editingAccount ? 'Update Account' : 'Save Account'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </dialog>
  );
}

export default AccountsModal;
