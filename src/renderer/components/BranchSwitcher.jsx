import React, { useState, useEffect } from 'react';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';

const BranchSwitcher = () => {
  const { branches } = useRepoStore();
  const { loadBranches, checkout, createBranch, deleteBranch } = useGit();
  const [newBranchName, setNewBranchName] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  const handleCheckout = async (branch) => {
    await checkout(branch);
  };

  const handleCreate = async () => {
    if (newBranchName.trim()) {
      await createBranch(newBranchName.trim());
      setNewBranchName('');
      setShowCreate(false);
    }
  };

  const handleDelete = async (branch) => {
    if (window.confirm(`Delete branch ${branch}?`)) {
      await deleteBranch(branch);
    }
  };

  if (!branches) {
    return <div>Loading branches...</div>;
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-medium mb-2">Current Branch: {branches.current}</h3>
      </div>

      <div>
        <h4 className="text-sm font-medium mb-2">Local Branches</h4>
        <div className="space-y-1">
          {branches.local.map((branch) => (
            <div key={branch} className="flex items-center justify-between p-2 bg-zinc-900 rounded">
              <span className={branch === branches.current ? 'text-indigo-400' : ''}>
                {branch}
              </span>
              <div className="space-x-2">
                {branch !== branches.current && (
                  <button
                    onClick={() => handleCheckout(branch)}
                    className="px-2 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs"
                  >
                    Checkout
                  </button>
                )}
                <button
                  onClick={() => handleDelete(branch)}
                  className="px-2 py-1 bg-red-600 hover:bg-red-700 rounded text-xs"
                  disabled={branch === branches.current}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h4 className="text-sm font-medium mb-2">Remote Branches</h4>
        <div className="space-y-1">
          {branches.remote.map((branch) => (
            <div key={branch} className="flex items-center justify-between p-2 bg-zinc-900 rounded">
              <span>{branch}</span>
              <button
                onClick={() => handleCheckout(branch)}
                className="px-2 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs"
              >
                Checkout
              </button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-3 py-1 bg-green-600 hover:bg-green-700 rounded text-sm"
        >
          {showCreate ? 'Cancel' : 'Create Branch'}
        </button>
        {showCreate && (
          <div className="mt-2 flex gap-2">
            <input
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              placeholder="Branch name"
              className="flex-1 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-sm"
            />
            <button
              onClick={handleCreate}
              className="px-3 py-1 bg-green-600 hover:bg-green-700 rounded text-sm"
            >
              Create
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default BranchSwitcher;