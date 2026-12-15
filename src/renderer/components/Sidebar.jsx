import React, { useEffect, useState } from 'react';
import useRepoStore from '../store/repoStore';
import useStore from '../hooks/useStore';
import useGit from '../hooks/useGit';

const Sidebar = () => {
  const { currentRepo, status, recentFolders, setShowAccountsModal, setCurrentRepo } = useRepoStore();
  const { loadRecentFolders, removeProject, renameProject } = useStore();
  const { setRepo } = useGit();
  
  const [renamingPath, setRenamingPath] = useState(null);
  const [newName, setNewName] = useState('');
  const [contextMenu, setContextMenu] = useState(null);

  useEffect(() => {
    const handleClick = () => setContextMenu(null);
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  useEffect(() => {
    loadRecentFolders();
  }, [loadRecentFolders]);

  useEffect(() => {
    const trayStatus = currentRepo ? `GitDock - ${currentRepo.name} (${status?.current || 'unknown'})` : 'GitDock - No repo';
    window.electronAPI.tray.setStatus(trayStatus);
  }, [currentRepo, status]);

  const handleContextMenu = (e, repo) => {
    e.preventDefault();
    setContextMenu({
      repo,
      x: e.clientX,
      y: e.clientY
    });
  };

  const handleOpenFolder = async () => {
    const result = await window.electronAPI.folders.open();
    if (result.success) {
      await setRepo(result.data.path);
    } else if (result.error !== 'User canceled') {
      alert(result.error);
    }
  };

  const handleSelectRepo = async (repo) => {
    await setRepo(repo.path);
  };

  const handleRemoveProject = async (e, path) => {
    e.stopPropagation();
    if (confirm('Remove this project from GitDock? (File remains on disk)')) {
      const result = await removeProject(path);
      if (result.success && currentRepo?.path === path) {
        setCurrentRepo(null);
      }
    }
  };

  const startRename = (e, repo) => {
    e.stopPropagation();
    setRenamingPath(repo.path);
    setNewName(repo.name);
  };

  const handleRename = async (e) => {
    e.preventDefault();
    if (!newName.trim() || newName === renamingPath.split('/').pop()) {
      setRenamingPath(null);
      return;
    }

    const result = await renameProject(renamingPath, newName.trim());
    if (result.success) {
      if (currentRepo?.path === renamingPath) {
        setRepo(result.data.path);
      }
      setRenamingPath(null);
    } else {
      alert(result.error);
    }
  };

  return (
    <div className="w-64 bg-zinc-900 border-r border-zinc-800 flex flex-col h-screen select-none">
      <div className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-500/20">
            GD
          </div>
          <h1 className="text-lg font-bold tracking-tight">GitDock</h1>
        </div>
        <button
          onClick={() => setShowAccountsModal(true)}
          className="p-2 hover:bg-zinc-800 rounded-lg transition-colors text-zinc-400 hover:text-white"
          title="Accounts"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </button>
      </div>

      <div className="px-4 mb-4">
        <button
          onClick={handleOpenFolder}
          className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 transition-all rounded-xl font-medium shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Add Project
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 space-y-6">
        {currentRepo && (
          <div className="px-2">
            <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2 px-2">Active</div>
            <div className="p-3 bg-zinc-800/50 rounded-xl border border-white/5 shadow-sm">
              <div className="font-semibold truncate">{currentRepo.name}</div>
              <div className="text-sm text-indigo-400 mt-1 flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 20l4-16m2 16l4-16" />
                </svg>
                {status?.current || 'unknown'}
              </div>
              {status && (
                <div className="flex gap-2 mt-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${status.isClean ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                    {status.isClean ? 'Clean' : 'Modified'}
                  </span>
                  {(status.ahead > 0 || status.behind > 0) && (
                    <span className="px-2 py-0.5 bg-blue-500/10 text-blue-500 rounded-full text-[10px] font-bold">
                      {status.ahead > 0 && `↑${status.ahead}`} {status.behind > 0 && `↓${status.behind}`}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="px-2 pb-4">
          <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2 px-2">Recent Projects</div>
          <div className="space-y-1">
            {recentFolders.length === 0 && (
              <div className="px-2 text-sm text-zinc-600 italic">No recent repos</div>
            )}
            {recentFolders.map((repo, index) => (
              <div
                key={index}
                className="group relative"
              >
                {renamingPath === repo.path ? (
                  <form onSubmit={handleRename} className="p-2">
                    <input
                      autoFocus
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      onBlur={() => setRenamingPath(null)}
                      className="w-full bg-zinc-800 border border-indigo-500 rounded px-2 py-1 text-sm outline-none"
                    />
                  </form>
                ) : (
                  <button
                    onClick={() => handleSelectRepo(repo)}
                    onContextMenu={(e) => handleContextMenu(e, repo)}
                    className={`w-full text-left p-2 rounded-lg text-sm transition-all flex items-center gap-2 ${
                      currentRepo?.path === repo.path ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
                    }`}
                  >
                    <svg className="w-4 h-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                    </svg>
                    <span className="truncate">{repo.name}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {contextMenu && (
        <div 
          className="fixed z-50 bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl overflow-hidden py-1 w-48"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={(e) => {
              startRename(e, contextMenu.repo);
              setContextMenu(null);
            }}
            className="w-full text-left px-4 py-2 text-sm hover:bg-indigo-600 hover:text-white transition-colors flex items-center gap-3"
          >
            <svg className="w-4 h-4 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Rename Project
          </button>
          <div className="h-px bg-zinc-800 my-1" />
          <button
            onClick={(e) => {
              handleRemoveProject(e, contextMenu.repo.path);
              setContextMenu(null);
            }}
            className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-red-500 hover:text-white transition-colors flex items-center gap-3"
          >
            <svg className="w-4 h-4 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Remove from GitDock
          </button>
        </div>
      )}
    </div>
  );
};

export default Sidebar;