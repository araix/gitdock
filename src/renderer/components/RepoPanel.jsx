import React, { useState, useEffect } from 'react';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';
import CommitBox from './CommitBox';
import BranchSwitcher from './BranchSwitcher';
import PlatformPanel from './PlatformPanel';
import LogViewer from './LogViewer';

const RepoPanel = () => {
  const [activeTab, setActiveTab] = useState('changes');
  const [remoteOrigin, setRemoteOrigin] = useState(null);
  const { currentRepo } = useRepoStore();
  const { getRemoteOrigin } = useGit();

  useEffect(() => {
    if (currentRepo) {
      loadRemoteOrigin();
    } else {
      setRemoteOrigin(null);
    }
  }, [currentRepo]);

  const loadRemoteOrigin = async () => {
    try {
      const result = await getRemoteOrigin();
      if (result.success) {
        setRemoteOrigin(result.data);
      }
    } catch (error) {
      console.error('Failed to get remote origin:', error);
    }
  };

  const getPlatform = (url) => {
    if (!url) return null;
    if (url.includes('github.com')) return 'github';
    if (url.includes('gitlab.com') || url.includes('gitlab.')) return 'gitlab';
    if (url.includes('bitbucket.org') || url.includes('bitbucket.')) return 'bitbucket';
    return null;
  };

  const platform = getPlatform(remoteOrigin);

  const tabs = [
    { id: 'changes', label: 'Changes', icon: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z' },
    { id: 'branches', label: 'Branches', icon: 'M7 20l4-16m2 16l4-16' },
    { id: 'log', label: 'History', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
    ...(platform ? [{ id: platform, label: platform.charAt(0).toUpperCase() + platform.slice(1), icon: 'M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9' }] : []),
  ];

  if (!currentRepo) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-zinc-950 text-zinc-500 overflow-hidden select-none">
        <div className="w-20 h-20 bg-zinc-900 rounded-3xl flex items-center justify-center mb-6 border border-white/5 shadow-2xl">
          <svg className="w-10 h-10 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
        </div>
        <h2 className="text-xl font-medium text-zinc-300">No Project Active</h2>
        <p className="mt-2 text-sm max-w-xs text-center opacity-60">
          Add a project from the sidebar to start managing your code.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-zinc-950 overflow-hidden">
      <div className="h-14 border-b border-zinc-900 flex items-center px-4 justify-between select-none">
        <div className="flex gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 h-9 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                activeTab === tab.id
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900'
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={tab.icon} />
              </svg>
              {tab.label}
            </button>
          ))}
        </div>
        
        <div className="flex items-center gap-4 text-xs font-medium text-zinc-500">
          <div className="flex items-center gap-1.5 grayscale opacity-50 hover:grayscale-0 hover:opacity-100 transition-all cursor-default">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Sync Active
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 animate-in">
        {activeTab === 'changes' && <CommitBox />}
        {activeTab === 'branches' && <BranchSwitcher />}
        {activeTab === 'log' && <LogViewer />}
        {(activeTab === 'github' || activeTab === 'gitlab' || activeTab === 'bitbucket') && (
          <PlatformPanel platform={activeTab} remoteOrigin={remoteOrigin} />
        )}
      </div>
    </div>
  );
};

export default RepoPanel;