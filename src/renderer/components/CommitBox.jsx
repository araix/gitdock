import React, { useState, useEffect } from 'react';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';

const CommitBox = () => {
  const { status } = useRepoStore();
  const { stage, unstage, commit } = useGit();
  const [message, setMessage] = useState('');
  const [selectedStaged, setSelectedStaged] = useState([]);
  const [selectedUnstaged, setSelectedUnstaged] = useState([]);

  useEffect(() => {
    // Reset selections when status changes
    setSelectedStaged([]);
    setSelectedUnstaged([]);
  }, [status]);

  const handleStage = async () => {
    if (selectedUnstaged.length > 0) {
      await stage(selectedUnstaged);
      setSelectedUnstaged([]);
    }
  };

  const handleUnstage = async () => {
    if (selectedStaged.length > 0) {
      await unstage(selectedStaged);
      setSelectedStaged([]);
    }
  };

  const handleCommit = async () => {
    if (message.trim()) {
      await commit(message.trim());
      setMessage('');
    }
  };

  const toggleStaged = (file) => {
    setSelectedStaged(prev =>
      prev.includes(file) ? prev.filter(f => f !== file) : [...prev, file]
    );
  };

  const toggleUnstaged = (file) => {
    setSelectedUnstaged(prev =>
      prev.includes(file) ? prev.filter(f => f !== file) : [...prev, file]
    );
  };

  if (!status) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-600">
        <p>Loading repository status...</p>
      </div>
    );
  }

  const FileList = ({ items, title, onToggle, selected, onAction, actionLabel, actionColor }) => (
    <div className="flex-1 flex flex-col min-h-[250px] bg-zinc-900/50 rounded-2xl border border-white/5 overflow-hidden">
      <div className="px-4 py-3 bg-zinc-900/80 border-b border-white/5 flex justify-between items-center">
        <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">{title}</h3>
        <span className="text-[10px] px-1.5 py-0.5 bg-zinc-800 rounded font-mono text-zinc-400">{items.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full opacity-30">
            <svg className="w-8 h-8 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-xs">No changes</span>
          </div>
        ) : (
          items.map((file, index) => (
            <div
              key={index}
              onClick={() => onToggle(file)}
              className={`group flex items-center justify-between text-sm px-3 py-2 cursor-pointer rounded-lg transition-all mb-1 ${
                selected.includes(file) ? 'bg-indigo-600/20 text-indigo-300 ring-1 ring-indigo-500/20' : 'hover:bg-white/5 text-zinc-400'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <span className={`w-1.5 h-1.5 rounded-full ${title.includes('Unstaged') ? 'bg-amber-500' : 'bg-emerald-500'} opacity-60`}></span>
                <span className="truncate">{file}</span>
              </div>
              <div className={`w-4 h-4 rounded border border-white/10 flex items-center justify-center transition-all ${selected.includes(file) ? 'bg-indigo-600 border-indigo-500' : 'group-hover:border-white/20'}`}>
                {selected.includes(file) && <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>}
              </div>
            </div>
          ))
        )}
      </div>
      <div className="p-3 border-t border-white/5 bg-zinc-900/30">
        <button
          onClick={onAction}
          disabled={selected.length === 0}
          className={`w-full py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-30 disabled:cursor-not-allowed ${actionColor}`}
        >
          {actionLabel} Selected
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="grid grid-cols-2 gap-6">
        <FileList
          items={status.unstaged}
          title="Unstaged Changes"
          onToggle={toggleUnstaged}
          selected={selectedUnstaged}
          onAction={handleStage}
          actionLabel="Stage"
          actionColor="bg-zinc-800 hover:bg-zinc-700 text-white"
        />
        <FileList
          items={status.staged}
          title="Staged Changes"
          onToggle={toggleStaged}
          selected={selectedStaged}
          onAction={handleUnstage}
          actionLabel="Unstage"
          actionColor="bg-zinc-800 hover:bg-zinc-700 text-white"
        />
      </div>

      <div className="bg-zinc-900/50 rounded-2xl border border-white/5 p-4 space-y-4 shadow-xl">
        <div className="flex items-center justify-between px-2">
          <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-500">Commit Message</h3>
          <span className="text-[10px] text-zinc-600">Enter a descriptive message</span>
        </div>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full bg-zinc-950/50 border border-white/5 rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all placeholder:text-zinc-700 h-32 resize-none"
          placeholder="What changed in this commit?"
        />
        <div className="flex justify-end pt-2">
          <button
            onClick={handleCommit}
            disabled={!message.trim() || status.staged.length === 0}
            className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-600 disabled:cursor-not-allowed rounded-xl font-bold transition-all shadow-lg shadow-indigo-600/20 active:scale-95"
          >
            Commit to {status.current}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CommitBox;