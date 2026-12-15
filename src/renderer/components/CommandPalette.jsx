import React, { useState, useEffect, useMemo } from 'react';
import Fuse from 'fuse.js';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';
import useStore from '../hooks/useStore';

const commands = [
  {
    name: 'Git Status',
    action: async (hooks) => {
      const result = await hooks.git.status();
      if (result.success) {
        console.log('Status:', result.data);
        alert('Status checked - see console');
      }
    },
    keywords: ['status', 'git', 'check'],
  },
  {
    name: 'Stage All',
    action: async (hooks) => {
      const result = await hooks.git.stage('.');
      if (result.success) {
        alert('All files staged');
        hooks.git.status(); // refresh
      }
    },
    keywords: ['stage', 'add', 'git'],
  },
  {
    name: 'Commit',
    action: async (hooks) => {
      const message = prompt('Commit message:');
      if (message) {
        const result = await hooks.git.commit(message);
        if (result.success) {
          alert('Committed');
          hooks.git.status();
        }
      }
    },
    keywords: ['commit', 'git'],
  },
  {
    name: 'Push',
    action: async (hooks) => {
      const result = await hooks.git.push();
      if (result.success) {
        alert('Pushed');
      } else {
        alert('Push failed: ' + result.error);
      }
    },
    keywords: ['push', 'git', 'remote'],
  },
  {
    name: 'Pull',
    action: async (hooks) => {
      const result = await hooks.git.pull();
      if (result.success) {
        alert('Pulled');
      } else {
        alert('Pull failed: ' + result.error);
      }
    },
    keywords: ['pull', 'git', 'remote'],
  },
  {
    name: 'Open Folder',
    action: async (hooks) => {
      const result = await window.electronAPI.folders.open();
      if (result.success) {
        await hooks.git.setRepo(result.data.path);
      }
    },
    keywords: ['open', 'folder', 'repo'],
  },
];

function CommandPalette() {
  const [show, setShow] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { recentFolders } = useRepoStore();
  const git = useGit();
  const store = useStore();

  const hooks = { git, store };

  // Add dynamic commands for recent repos
  const allCommands = useMemo(() => {
    const dynamicCommands = recentFolders.map((repo) => ({
      name: `Switch to ${repo.name}`,
      action: async () => {
        await git.setRepo(repo.path);
      },
      keywords: ['switch', 'repo', repo.name],
    }));
    return [...commands, ...dynamicCommands];
  }, [recentFolders, git]);

  const fuse = useMemo(() => new Fuse(allCommands, {
    keys: ['name', 'keywords'],
    threshold: 0.3,
  }), [allCommands]);

  const filteredCommands = useMemo(() => {
    if (!search) return allCommands.slice(0, 10);
    return fuse.search(search).slice(0, 10).map(result => result.item);
  }, [search, fuse, allCommands]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredCommands]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setShow(true);
      }
      if (!show) return;

      if (e.key === 'Escape') {
        setShow(false);
        setSearch('');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, filteredCommands.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredCommands[selectedIndex]) {
          filteredCommands[selectedIndex].action(hooks);
          setShow(false);
          setSearch('');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [show, selectedIndex, filteredCommands, hooks]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center pt-20 z-50">
      <div className="bg-zinc-900 rounded-lg w-full max-w-md max-h-96 overflow-hidden">
        <input
          type="text"
          placeholder="Type a command..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full p-4 bg-zinc-800 text-white border-none outline-none rounded-t-lg"
          autoFocus
        />
        <div className="max-h-80 overflow-y-auto">
          {filteredCommands.map((cmd, index) => (
            <div
              key={index}
              onClick={() => {
                cmd.action(hooks);
                setShow(false);
                setSearch('');
              }}
              className={`p-3 cursor-pointer ${
                index === selectedIndex ? 'bg-zinc-700' : 'hover:bg-zinc-800'
              }`}
            >
              {cmd.name}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default CommandPalette;