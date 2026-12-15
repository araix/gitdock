import React, { useState, useEffect } from 'react';
import useGit from '../hooks/useGit';

const LogViewer = () => {
  const { log } = useGit();
  const [commits, setCommits] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLog();
  }, []);

  const loadLog = async () => {
    setLoading(true);
    try {
      const result = await log(50); // Load last 50 commits
      if (result.success) {
        setCommits(result.data.all || []);
      }
    } catch (error) {
      console.error('Failed to load log:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div>Loading commit history...</div>;
  }

  return (
    <div className="space-y-2">
      <h3 className="text-lg font-medium mb-4">Commit History</h3>
      {commits.length === 0 ? (
        <div className="text-gray-500">No commits found</div>
      ) : (
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {commits.map((commit, index) => (
            <div key={commit.hash} className="bg-zinc-900 rounded p-3">
              <div className="flex justify-between items-start mb-2">
                <div className="font-mono text-sm text-indigo-400">
                  {commit.hash.substring(0, 7)}
                </div>
                <div className="text-xs text-gray-400">
                  {new Date(commit.date).toLocaleString()}
                </div>
              </div>
              <div className="text-sm mb-1">{commit.message}</div>
              <div className="text-xs text-gray-500">
                by {commit.author}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LogViewer;