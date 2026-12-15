import React, { useState, useEffect } from 'react';
import useRepoStore from '../store/repoStore';

const PLATFORMS = [
  { value: 'github', label: 'GitHub' },
  { value: 'gitlab', label: 'GitLab' },
  { value: 'bitbucket', label: 'Bitbucket' },
  { value: 'custom', label: 'Custom' },
];

function AccountsModal() {
  const { showAccountsModal, setShowAccountsModal, accounts, setAccounts } = useRepoStore();
  const [editingAccount, setEditingAccount] = useState(null);
  const [formData, setFormData] = useState({
    platform: 'github',
    username: '',
    displayName: '',
    token: '',
    baseUrl: '',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (showAccountsModal) {
      loadAccounts();
    }
  }, [showAccountsModal]);

  const loadAccounts = async () => {
    try {
      const result = await window.electronAPI.accounts.get();
      if (result.success) {
        setAccounts(result.data);
      }
    } catch (error) {
      console.error('Failed to load accounts:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const account = {
        id: editingAccount ? editingAccount.id : `${formData.platform}-${Date.now()}`,
        platform: formData.platform,
        username: formData.username,
        displayName: formData.displayName,
        baseUrl: formData.platform === 'custom' ? formData.baseUrl : undefined,
      };

      const result = await window.electronAPI.accounts.save(account, formData.token);
      if (result.success) {
        await loadAccounts();
        resetForm();
        if (editingAccount) setEditingAccount(null);
      } else {
        alert(result.error);
      }
    } catch (error) {
      console.error('Failed to save account:', error);
      alert('Failed to save account');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (accountId) => {
    if (!confirm('Are you sure you want to delete this account?')) return;

    try {
      const result = await window.electronAPI.accounts.delete(accountId);
      if (result.success) {
        await loadAccounts();
      } else {
        alert(result.error);
      }
    } catch (error) {
      console.error('Failed to delete account:', error);
      alert('Failed to delete account');
    }
  };

  const handleEdit = (account) => {
    setEditingAccount(account);
    setFormData({
      platform: account.platform,
      username: account.username,
      displayName: account.displayName,
      token: '', // Don't show existing token
      baseUrl: account.baseUrl || '',
    });
  };

  const resetForm = () => {
    setFormData({
      platform: 'github',
      username: '',
      displayName: '',
      token: '',
      baseUrl: '',
    });
  };

  const closeModal = () => {
    setShowAccountsModal(false);
    setEditingAccount(null);
    resetForm();
  };

  if (!showAccountsModal) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-zinc-900 rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Manage Accounts</h2>
          <button onClick={closeModal} className="text-zinc-400 hover:text-white">✕</button>
        </div>

        {/* Accounts List */}
        <div className="mb-6">
          <h3 className="text-lg font-medium mb-2">Your Accounts</h3>
          {accounts.length === 0 ? (
            <p className="text-zinc-400">No accounts configured</p>
          ) : (
            <div className="space-y-2">
              {accounts.map((account) => (
                <div key={account.id} className="flex items-center justify-between p-2 bg-zinc-800 rounded">
                  <div>
                    <div className="font-medium">{account.displayName}</div>
                    <div className="text-sm text-zinc-400">{account.platform} - {account.username}</div>
                  </div>
                  <div className="flex space-x-2">
                    <button onClick={() => handleEdit(account)} className="text-blue-400 hover:text-blue-300">Edit</button>
                    <button onClick={() => handleDelete(account.id)} className="text-red-400 hover:text-red-300">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add/Edit Form */}
        <form onSubmit={handleSubmit}>
          <h3 className="text-lg font-medium mb-2">{editingAccount ? 'Edit Account' : 'Add New Account'}</h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Platform</label>
              <select
                value={formData.platform}
                onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                className="w-full p-2 bg-zinc-800 border border-zinc-700 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                {PLATFORMS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Username</label>
              <input
                type="text"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="w-full p-2 bg-zinc-800 border border-zinc-700 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Display Name</label>
              <input
                type="text"
                value={formData.displayName}
                onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                className="w-full p-2 bg-zinc-800 border border-zinc-700 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Personal Access Token</label>
              <input
                type="password"
                value={formData.token}
                onChange={(e) => setFormData({ ...formData, token: e.target.value })}
                className="w-full p-2 bg-zinc-800 border border-zinc-700 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            {formData.platform === 'custom' && (
              <div>
                <label className="block text-sm font-medium mb-1">Base URL</label>
                <input
                  type="url"
                  value={formData.baseUrl}
                  onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })}
                  placeholder="https://your-git-server.com"
                  className="w-full p-2 bg-zinc-800 border border-zinc-700 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            )}
          </div>

          <div className="flex justify-end space-x-2 mt-6">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded disabled:opacity-50"
            >
              {loading ? 'Saving...' : (editingAccount ? 'Update' : 'Add Account')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AccountsModal;