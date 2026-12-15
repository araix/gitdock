import React, { useState, useEffect, useMemo, useRef } from 'react';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';
import { formatRelativeTime, copyToClipboard } from '../utils/helpers';
import DiffViewer from './DiffViewer';
import { IconSearch, IconRefresh, IconCopy, IconCheck } from './Icons';

const LogViewer = () => {
  const currentRepo = useRepoStore((s) => s.currentRepo);
  const addToast = useRepoStore((s) => s.addToast);
  const { log, showCommit } = useGit();

  const [commits, setCommits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [limit, setLimit] = useState(50);
  const [selectedHash, setSelectedHash] = useState(null);
  const [commitDetail, setCommitDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [copiedHash, setCopiedHash] = useState(null);

  const loadReqRef = useRef(0);
  const detailReqRef = useRef(0);

  const loadLog = async (nextLimit = limit) => {
    const reqId = ++loadReqRef.current;
    setLoading(true);
    try {
      const result = await log(nextLimit);
      if (reqId !== loadReqRef.current) return;
      if (result?.success) {
        const list = Array.isArray(result.data) ? result.data : (result.data?.all || []);
        setCommits(list);
        if (list.length > 0) {
          setSelectedHash((prev) => (prev && list.some((c) => c.hash === prev) ? prev : list[0].hash));
        } else {
          setSelectedHash(null);
          setCommitDetail(null);
        }
      } else {
        setCommits([]);
        addToast(result?.error || 'Failed to load commit history', 'error');
      }
    } finally {
      if (reqId === loadReqRef.current) setLoading(false);
    }
  };

  // Reload whenever repo or limit changes
  useEffect(() => {
    setSelectedHash(null);
    setCommitDetail(null);
    if (currentRepo) {
      loadLog(limit);
    }
  }, [currentRepo?.path, limit]);

  // Fetch commit diff details when selecting a commit
  useEffect(() => {
    if (!selectedHash) {
      setCommitDetail(null);
      return;
    }
    const reqId = ++detailReqRef.current;
    setDetailLoading(true);
    showCommit(selectedHash).then((res) => {
      if (reqId !== detailReqRef.current) return;
      if (res?.success) {
        setCommitDetail(res.data);
      } else {
        setCommitDetail(null);
        addToast(res?.error || 'Failed to load commit details', 'error');
      }
      setDetailLoading(false);
    });
  }, [selectedHash, showCommit, addToast]);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return commits;
    return commits.filter(
      (c) =>
        c.message?.toLowerCase().includes(q) ||
        c.author?.toLowerCase().includes(q) ||
        c.hash?.toLowerCase().startsWith(q)
    );
  }, [commits, filter]);

  const handleCopyHash = async (e, hash) => {
    e.stopPropagation();
    const ok = await copyToClipboard(hash);
    if (ok) {
      setCopiedHash(hash);
      setTimeout(() => setCopiedHash(null), 1200);
    }
  };

  if (loading && commits.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-text-muted gap-2">
        <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span>Loading commit history…</span>
      </div>
    );
  }

  return (
    <div className="h-full flex min-h-0 overflow-hidden">
      {/* Left commit list */}
      <section aria-label="Commit history list" className="w-[340px] min-w-[260px] max-w-[46%] shrink-0 border-r border-border-main bg-bg-panel flex flex-col min-h-0">
        <div className="p-2 border-b border-border-main flex items-center gap-1.5 shrink-0">
          <div className="relative flex-1 min-w-0">
            <IconSearch className="w-3 h-3 text-text-muted absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search message, author, SHA…"
              aria-label="Filter commits"
              className="w-full h-7 pl-6 pr-2 bg-bg-input border border-border-main rounded text-[11px] text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
          </div>
          <select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            aria-label="Commit limit"
            className="h-7 px-1.5 bg-bg-input border border-border-main rounded text-[11px] font-mono text-text-secondary focus:outline-none focus:border-primary"
          >
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={200}>200</option>
          </select>
          <button
            type="button"
            onClick={() => loadLog(limit)}
            disabled={loading}
            className="h-7 w-7 rounded hover:bg-bg-hover text-text-muted hover:text-text-main flex items-center justify-center shrink-0 transition-colors"
            title="Refresh history"
            aria-label="Refresh history"
          >
            <IconRefresh className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-primary' : ''}`} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-border-main/60">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-text-muted">
              {commits.length === 0 ? 'No commits yet in this repository.' : 'No matching commits.'}
            </div>
          ) : (
            filtered.map((c) => {
              const selected = c.hash === selectedHash;
              return (
                <button
                  key={c.hash}
                  type="button"
                  onClick={() => setSelectedHash(c.hash)}
                  className={`w-full text-left px-3 py-2 transition-colors ${
                    selected ? 'bg-primary-soft/75 border-l-2 border-primary' : 'hover:bg-bg-hover/55 border-l-2 border-transparent'
                  }`}
                >
                  <div className="text-xs font-medium text-text-main truncate leading-snug">
                    {c.message}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-text-muted">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-primary bg-primary-soft px-1 rounded shrink-0">
                        {c.shortHash || c.hash.slice(0, 7)}
                      </span>
                      <span className="truncate">{c.author}</span>
                    </div>
                    <span className="font-mono shrink-0" title={c.date}>
                      {formatRelativeTime(c.date)}
                    </span>
                  </div>
                  {c.refs && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {c.refs.split(',').map((r) => r.trim()).filter(Boolean).slice(0, 3).map((refLabel) => (
                        <span
                          key={refLabel}
                          className="text-[9.5px] font-mono px-1 rounded bg-bg-card border border-border-main text-text-secondary truncate max-w-[160px]"
                        >
                          {refLabel}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right commit detail + diff */}
      <section aria-label="Commit details" className="flex-1 min-w-0 flex flex-col overflow-hidden bg-bg-main">
        {commitDetail && !detailLoading && (
          <div className="px-3 py-2.5 border-b border-border-main bg-bg-panel shrink-0 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-xs font-semibold text-text-main leading-snug break-words">
                {commitDetail.message}
              </h3>
              <button
                type="button"
                onClick={(e) => handleCopyHash(e, commitDetail.hash)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-bg-card border border-border-main hover:bg-bg-hover font-mono text-[10px] text-primary shrink-0 transition-colors"
                title="Copy full SHA"
              >
                {copiedHash === commitDetail.hash ? <IconCheck className="w-2.5 h-2.5 text-success" /> : <IconCopy className="w-2.5 h-2.5" />}
                {commitDetail.hash.slice(0, 7)}
              </button>
            </div>
            {commitDetail.body && (
              <p className="text-[11px] text-text-secondary whitespace-pre-wrap break-words leading-relaxed">
                {commitDetail.body}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-text-muted">
              <span>{commitDetail.author}{commitDetail.email ? ` <${commitDetail.email}>` : ''}</span>
              <span className="font-mono">{commitDetail.date ? new Date(commitDetail.date).toLocaleString() : ''}</span>
              {commitDetail.files?.length > 0 && (
                <span className="font-mono">{commitDetail.files.length} file{commitDetail.files.length === 1 ? '' : 's'}</span>
              )}
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-hidden">
          <DiffViewer
            diffText={commitDetail?.diff || ''}
            filePath={commitDetail ? `${commitDetail.hash.slice(0, 7)} — patch` : null}
            badge={commitDetail ? 'Commit' : null}
            loading={detailLoading}
            compact
            emptyTitle="Select a commit to inspect"
            emptySubtitle="Click any commit on the left to view its message and diff"
          />
        </div>
      </section>
    </div>
  );
};

export default LogViewer;
