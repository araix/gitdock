import React, { useState, useEffect, useCallback, useRef } from 'react';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';
import { getStatusMeta, splitFilePath, buildIgnoreSuggestions, copyToClipboard } from '../utils/helpers';
import DiffViewer from './DiffViewer';
import { IconPlus, IconMinus, IconUndo, IconCheck, IconAlert, IconChevronDown, IconEyeOff, IconFileText, IconCopy } from './Icons';

const CommitBox = () => {
  const currentRepo = useRepoStore((s) => s.currentRepo);
  const status = useRepoStore((s) => s.status);
  const selectedDiff = useRepoStore((s) => s.selectedDiff);
  const setSelectedDiff = useRepoStore((s) => s.setSelectedDiff);
  const openIgnoreModal = useRepoStore((s) => s.openIgnoreModal);
  const confirmDiscard = useRepoStore((s) => s.settings.confirmDiscard);
  const addToast = useRepoStore((s) => s.addToast);
  const requestConfirm = useRepoStore((s) => s.requestConfirm);

  const { stage, unstage, discard, commit, log, diff, addToGitignore } = useGit();

  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [amend, setAmend] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [diffText, setDiffText] = useState('');
  const [diffLoading, setDiffLoading] = useState(false);
  const [unpushedCommits, setUnpushedCommits] = useState([]);
  const [showUnpushed, setShowUnpushed] = useState(false);
  const [fileMenu, setFileMenu] = useState(null); // { file, staged, x, y }

  const diffReqRef = useRef(0);

  // Close file context menu on outside click, escape, or resize
  useEffect(() => {
    if (!fileMenu) return undefined;
    const close = () => setFileMenu(null);
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [fileMenu]);

  // Ensure selected file remains valid when status updates, or auto-select first file
  useEffect(() => {
    if (!status) return;
    const existsStaged = selectedDiff?.staged && status.staged.some((f) => f.path === selectedDiff.path);
    const existsUnstaged = selectedDiff && !selectedDiff.staged && status.unstaged.some((f) => f.path === selectedDiff.path);

    if (!existsStaged && !existsUnstaged) {
      if (status.unstaged.length > 0) {
        const first = status.unstaged[0];
        setSelectedDiff({ path: first.path, status: first.status, staged: false });
      } else if (status.staged.length > 0) {
        const first = status.staged[0];
        setSelectedDiff({ path: first.path, status: first.status, staged: true });
      } else {
        setSelectedDiff(null);
        setDiffText('');
      }
    }
  }, [status, selectedDiff, setSelectedDiff]);

  // Fetch diff whenever selected file or status changes
  const fetchDiff = useCallback(async (target) => {
    if (!target) {
      setDiffText('');
      return;
    }
    const reqId = ++diffReqRef.current;
    setDiffLoading(true);
    try {
      const res = await diff(target.path, {
        staged: Boolean(target.staged),
        untracked: target.status === 'U',
      });
      if (reqId === diffReqRef.current) {
        if (res?.success) {
          setDiffText(res.data || '');
        } else {
          setDiffText('');
          addToast(res?.error || 'Failed to load diff', 'error');
        }
      }
    } finally {
      if (reqId === diffReqRef.current) {
        setDiffLoading(false);
      }
    }
  }, [diff, addToast]);

  useEffect(() => {
    fetchDiff(selectedDiff);
  }, [selectedDiff, currentRepo?.path, status, fetchDiff]);

  // Load unpushed commits when ahead > 0
  useEffect(() => {
    let active = true;
    const repoPath = currentRepo?.path;
    if (status?.ahead > 0 && repoPath) {
      log(Math.min(status.ahead, 20)).then((res) => {
        if (active && res?.success && useRepoStore.getState().currentRepo?.path === repoPath) {
          setUnpushedCommits(Array.isArray(res.data) ? res.data : []);
        }
      });
    } else {
      setUnpushedCommits([]);
    }
    return () => { active = false; };
  }, [status?.ahead, currentRepo?.path, log]);

  const handleStage = async (files) => {
    setIsWorking(true);
    try {
      const res = await stage(files);
      if (!res?.success) addToast(res?.error || 'Failed to stage changes', 'error');
    } finally {
      setIsWorking(false);
    }
  };

  const handleUnstage = async (files) => {
    setIsWorking(true);
    try {
      const res = await unstage(files);
      if (!res?.success) addToast(res?.error || 'Failed to unstage changes', 'error');
    } finally {
      setIsWorking(false);
    }
  };

  const handleDiscard = async (file) => {
    const isUntracked = file.status === 'U';
    if (confirmDiscard !== false) {
      const confirmed = await requestConfirm({
        title: isUntracked ? 'Delete untracked file?' : 'Discard changes?',
        message: isUntracked
          ? `"${file.path}" will be permanently deleted from disk.`
          : `All unstaged edits to "${file.path}" will be lost and reverted to HEAD.`,
        confirmLabel: isUntracked ? 'Delete File' : 'Discard',
        danger: true,
      });
      if (!confirmed) return;
    }

    setIsWorking(true);
    try {
      const res = await discard([file]);
      if (res?.success) {
        addToast(isUntracked ? `Deleted ${file.path}` : `Discarded ${file.path}`, 'info', 2200);
      } else {
        addToast(res?.error || 'Failed to discard changes', 'error');
      }
    } finally {
      setIsWorking(false);
    }
  };

  const handleCommit = async (e) => {
    if (e) e.preventDefault();
    const title = summary.trim();
    if (!title) return;
    if (!amend && (!status || status.staged.length === 0)) {
      addToast('Stage at least one file before committing', 'warning');
      return;
    }

    const fullMessage = description.trim() ? `${title}\n\n${description.trim()}` : title;
    setIsCommitting(true);
    try {
      const res = await commit(fullMessage, { amend });
      if (res?.success) {
        setSummary('');
        setDescription('');
        setAmend(false);
        addToast(amend ? 'Commit amended' : `Committed to ${status?.current || 'HEAD'}`, 'success', 2500);
      } else {
        addToast(res?.error || 'Commit failed', 'error');
      }
    } finally {
      setIsCommitting(false);
    }
  };

  const handleCommitKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleCommit();
    }
  };

  if (!status) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-text-muted gap-2">
        <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span>Loading repository status…</span>
      </div>
    );
  }

  const canCommit =
    Boolean(summary.trim()) &&
    !isCommitting &&
    (amend ? status.hasCommits !== false : status.staged.length > 0);

  const summaryLen = summary.length;
  const commitBtnLabel = amend
    ? 'Amend Commit'
    : status.current
      ? `Commit to ${status.current}`
      : 'Commit';

  const openFileMenu = (e, file, staged) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 220;
    const menuHeight = 230;
    const x = Math.min(e.clientX, Math.max(8, window.innerWidth - menuWidth - 8));
    const y = Math.min(e.clientY, Math.max(8, window.innerHeight - menuHeight - 8));
    setFileMenu({ file, staged, x, y });
  };

  const handleQuickIgnore = async (pattern, file, staged) => {
    setFileMenu(null);
    const isTracked = staged || file.status !== 'U';
    let untrackPaths = [];

    if (isTracked) {
      const confirmed = await requestConfirm({
        title: `Ignore "${pattern}" & untrack file?`,
        message: `"${file.path}" is already tracked by Git. Adding "${pattern}" to .gitignore will also untrack it (git rm --cached) while keeping it on disk.`,
        confirmLabel: 'Ignore & Untrack',
        danger: true,
      });
      if (!confirmed) return;
      untrackPaths = [file.path];
    }

    setIsWorking(true);
    try {
      const res = await addToGitignore([pattern], { untrackPaths });
      if (res?.success) {
        const added = res.data?.added?.length > 0;
        addToast(
          added ? `Added "${pattern}" to .gitignore` : `"${pattern}" is already in .gitignore`,
          added ? 'success' : 'info',
          2400
        );
      } else {
        addToast(res?.error || 'Failed to update .gitignore', 'error');
      }
    } finally {
      setIsWorking(false);
    }
  };

  const renderFileRow = (file, staged) => {
    const meta = getStatusMeta(file.status);
    const { dir, name } = splitFilePath(file.path);
    const isSelected = selectedDiff?.path === file.path && Boolean(selectedDiff?.staged) === staged;

    return (
      <div
        key={`${staged ? 's' : 'u'}-${file.path}`}
        onContextMenu={(e) => openFileMenu(e, file, staged)}
        className={`group flex items-center gap-1.5 px-2 py-1 rounded text-xs transition-colors ${
          isSelected ? 'bg-primary-soft text-text-main' : 'hover:bg-bg-hover/70 text-text-secondary'
        }`}
      >
        <button
          type="button"
          onClick={() => setSelectedDiff({ path: file.path, status: file.status, staged })}
          className="flex-1 min-w-0 flex items-center gap-1.5 text-left"
          title={file.from ? `${file.from} → ${file.path}` : file.path}
        >
          <span
            className={`w-3 text-center font-mono text-[10px] font-bold shrink-0 ${meta.className}`}
            title={meta.title}
          >
            {meta.label}
          </span>
          <span className="truncate font-mono text-[11.5px] text-text-main">{name}</span>
          {dir && (
            <span className="truncate font-mono text-[10px] text-text-muted flex-1">{dir}</span>
          )}
        </button>

        <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            disabled={isWorking}
            onClick={() => openIgnoreModal({ mode: 'mark', file: { path: file.path, status: file.status, staged } })}
            className="p-0.5 rounded hover:bg-bg-card text-text-muted hover:text-text-main transition-colors"
            title="Add to .gitignore…"
            aria-label={`Ignore ${file.path}`}
          >
            <IconEyeOff className="w-3 h-3" />
          </button>
          {!staged && (
            <>
              <button
                type="button"
                disabled={isWorking}
                onClick={() => handleDiscard(file)}
                className="p-0.5 rounded hover:bg-danger/15 text-text-muted hover:text-danger transition-colors"
                title={file.status === 'U' ? 'Delete untracked file' : 'Discard changes'}
                aria-label={`Discard ${file.path}`}
              >
                <IconUndo className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={isWorking}
                onClick={() => handleStage([file.path])}
                className="p-0.5 rounded hover:bg-primary/20 text-text-muted hover:text-primary transition-colors"
                title="Stage file"
                aria-label={`Stage ${file.path}`}
              >
                <IconPlus className="w-3 h-3" />
              </button>
            </>
          )}
          {staged && (
            <button
              type="button"
              disabled={isWorking}
              onClick={() => handleUnstage([file.path])}
              className="p-0.5 rounded hover:bg-bg-card text-text-muted hover:text-text-main transition-colors"
              title="Unstage file"
              aria-label={`Unstage ${file.path}`}
            >
              <IconMinus className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const selectedBadge = selectedDiff
    ? selectedDiff.staged
      ? 'Staged'
      : selectedDiff.status === 'U'
        ? 'Untracked'
        : selectedDiff.status === 'C'
          ? 'Conflict'
          : 'Unstaged'
    : null;

  return (
    <div className="h-full flex min-h-0 overflow-hidden">
      {/* Left pane: changes + commit composer */}
      <section
        aria-label="Changes and commit"
        className="w-[272px] min-w-[230px] max-w-[40%] shrink-0 border-r border-border-main bg-bg-panel flex flex-col min-h-0"
      >
        {/* Scrollable file lists */}
        <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-2">
          {status.conflicted?.length > 0 && (
            <div className="px-2 py-1.5 rounded bg-danger/10 border border-danger/30 text-[11px] text-danger flex items-start gap-1.5">
              <IconAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{status.conflicted.length} merge conflict{status.conflicted.length > 1 ? 's' : ''} detected. Resolve before committing.</span>
            </div>
          )}

          {/* Staged section */}
          {status.staged.length > 0 && (
            <div>
              <div className="px-2 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                <span>Staged ({status.staged.length})</span>
                <button
                  type="button"
                  disabled={isWorking}
                  onClick={() => handleUnstage('.')}
                  className="text-[10px] font-medium normal-case tracking-normal text-primary hover:underline disabled:opacity-50"
                >
                  Unstage all
                </button>
              </div>
              <div className="space-y-0.5">
                {status.staged.map((f) => renderFileRow(f, true))}
              </div>
            </div>
          )}

          {/* Unstaged / untracked section */}
          <div>
            <div className="px-2 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              <span>Changes ({status.unstaged.length})</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openIgnoreModal({ mode: 'manage' })}
                  className="p-0.5 rounded hover:bg-bg-hover text-text-muted hover:text-text-main transition-colors"
                  title="Manage .gitignore rules"
                  aria-label="Manage .gitignore rules"
                >
                  <IconFileText className="w-3 h-3" />
                </button>
                {status.unstaged.length > 0 && (
                  <button
                    type="button"
                    disabled={isWorking}
                    onClick={() => handleStage('.')}
                    className="text-[10px] font-medium normal-case tracking-normal text-primary hover:underline disabled:opacity-50"
                  >
                    Stage all
                  </button>
                )}
              </div>
            </div>
            {status.unstaged.length === 0 ? (
              status.staged.length === 0 ? (
                <div className="px-2 py-8 text-center text-text-muted">
                  <IconCheck className="w-5 h-5 mx-auto mb-1 text-success opacity-80" />
                  <p className="text-xs text-text-secondary font-medium">Working tree clean</p>
                  <p className="text-[11px] mt-0.5">No uncommitted changes</p>
                </div>
              ) : (
                <div className="px-2 py-2 text-[11px] text-text-muted italic">All changes staged</div>
              )
            ) : (
              <div className="space-y-0.5">
                {status.unstaged.map((f) => renderFileRow(f, false))}
              </div>
            )}
          </div>
        </div>

        {/* Unpushed commits strip */}
        {unpushedCommits.length > 0 && (
          <div className="border-t border-border-main bg-bg-sidebar/60 shrink-0">
            <button
              type="button"
              onClick={() => setShowUnpushed((v) => !v)}
              className="w-full px-2.5 py-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-text-muted hover:text-text-main"
            >
              <span>Unpushed ({status.ahead})</span>
              <IconChevronDown className={`w-3 h-3 transition-transform ${showUnpushed ? 'rotate-180' : ''}`} />
            </button>
            {showUnpushed && (
              <div className="px-2 pb-2 space-y-1 max-h-28 overflow-y-auto">
                {unpushedCommits.map((c) => (
                  <div key={c.hash} className="flex items-center gap-1.5 text-[11px]">
                    <span className="font-mono text-[10px] text-primary shrink-0">{c.shortHash || c.hash.slice(0, 7)}</span>
                    <span className="truncate text-text-secondary">{c.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Compact commit form */}
        <form onSubmit={handleCommit} className="p-2 border-t border-border-main bg-bg-sidebar/40 space-y-1.5 shrink-0">
          <div className="relative">
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              onKeyDown={handleCommitKeyDown}
              placeholder={amend ? 'Amended commit summary' : 'Commit summary'}
              aria-label="Commit summary"
              className="w-full h-7 px-2 pr-9 bg-bg-input border border-border-main rounded text-xs text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
            {summaryLen > 0 && (
              <span
                className={`absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono tabular-nums ${
                  summaryLen > 72 ? 'text-danger' : summaryLen > 50 ? 'text-warning' : 'text-text-muted'
                }`}
              >
                {summaryLen}
              </span>
            )}
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={handleCommitKeyDown}
            placeholder="Description (optional)"
            aria-label="Commit description"
            rows={2}
            className="w-full px-2 py-1.5 bg-bg-input border border-border-main rounded text-xs text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary resize-none"
          />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <label className="flex items-center gap-1.5 text-[11px] text-text-secondary select-none cursor-pointer">
              <input
                type="checkbox"
                checked={amend}
                onChange={(e) => setAmend(e.target.checked)}
                disabled={status.hasCommits === false}
                className="rounded border-border-strong"
              />
              <span>Amend</span>
            </label>
            <button
              type="submit"
              disabled={!canCommit}
              className="h-7 px-3 rounded bg-primary hover:bg-primary-hover disabled:bg-bg-card disabled:text-text-muted disabled:border disabled:border-border-main text-white text-xs font-medium transition-colors truncate max-w-[180px]"
              title="Commit (⌘Enter / Ctrl+Enter)"
            >
              {isCommitting ? 'Committing…' : commitBtnLabel}
            </button>
          </div>
        </form>
      </section>

      {/* Right pane: live pure-React diff viewer */}
      <section aria-label="Diff preview" className="flex-1 min-w-0 overflow-hidden">
        <DiffViewer
          diffText={diffText}
          filePath={selectedDiff?.path}
          badge={selectedBadge}
          loading={diffLoading}
          emptyTitle={status.isClean ? 'Working tree is clean' : 'Select a file to preview diff'}
          emptySubtitle={status.isClean ? 'Make edits to see diffs here' : 'Click any file in the changes pane'}
          onStage={
            selectedDiff && !selectedDiff.staged
              ? () => handleStage([selectedDiff.path])
              : undefined
          }
          onUnstage={
            selectedDiff?.staged
              ? () => handleUnstage([selectedDiff.path])
              : undefined
          }
          onDiscard={
            selectedDiff && !selectedDiff.staged
              ? () => handleDiscard({ path: selectedDiff.path, status: selectedDiff.status })
              : undefined
          }
          onIgnore={
            selectedDiff
              ? () => openIgnoreModal({ mode: 'mark', file: selectedDiff })
              : undefined
          }
        />
      </section>

      {/* File right-click context menu */}
      {fileMenu && (() => {
        const s = buildIgnoreSuggestions(fileMenu.file.path);
        const typeSuggestion = s.types[0];
        const folderSuggestion = s.folders[0];
        const fileSuggestion = s.files[0];

        return (
          <div
            role="menu"
            className="fixed z-[120] w-56 bg-bg-card border border-border-strong rounded-md shadow-xl py-1 animate-in"
            style={{ top: fileMenu.y, left: fileMenu.x }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = fileMenu;
                setFileMenu(null);
                openIgnoreModal({ mode: 'mark', file: { path: target.file.path, status: target.file.status, staged: target.staged } });
              }}
              className="w-full px-3 py-1.5 text-left text-xs text-text-main hover:bg-bg-hover flex items-center gap-2 transition-colors font-medium"
            >
              <IconEyeOff className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">Add to .gitignore…</span>
            </button>

            {fileSuggestion && (
              <button
                type="button"
                role="menuitem"
                onClick={() => handleQuickIgnore(fileSuggestion.pattern, fileMenu.file, fileMenu.staged)}
                className="w-full px-3 py-1.5 text-left text-[11px] text-text-secondary hover:bg-bg-hover hover:text-text-main flex items-center justify-between gap-2 transition-colors"
              >
                <span className="truncate">Ignore file</span>
                <span className="font-mono text-[10px] text-text-muted truncate max-w-[110px]">
                  {splitFilePath(fileSuggestion.pattern).name}
                </span>
              </button>
            )}
            {typeSuggestion && (
              <button
                type="button"
                role="menuitem"
                onClick={() => handleQuickIgnore(typeSuggestion.pattern, fileMenu.file, fileMenu.staged)}
                className="w-full px-3 py-1.5 text-left text-[11px] text-text-secondary hover:bg-bg-hover hover:text-text-main flex items-center justify-between gap-2 transition-colors"
              >
                <span className="truncate">Ignore type</span>
                <span className="font-mono text-[10px] text-text-muted truncate max-w-[110px]">
                  {typeSuggestion.pattern}
                </span>
              </button>
            )}
            {folderSuggestion && (
              <button
                type="button"
                role="menuitem"
                onClick={() => handleQuickIgnore(folderSuggestion.pattern, fileMenu.file, fileMenu.staged)}
                className="w-full px-3 py-1.5 text-left text-[11px] text-text-secondary hover:bg-bg-hover hover:text-text-main flex items-center justify-between gap-2 transition-colors"
              >
                <span className="truncate">Ignore folder</span>
                <span className="font-mono text-[10px] text-text-muted truncate max-w-[110px]">
                  {folderSuggestion.pattern}
                </span>
              </button>
            )}

            <div className="h-px bg-border-main my-1" />

            {fileMenu.staged ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = fileMenu.file.path;
                  setFileMenu(null);
                  handleUnstage([target]);
                }}
                className="w-full px-3 py-1.5 text-left text-xs text-text-main hover:bg-bg-hover flex items-center gap-2 transition-colors"
              >
                <IconMinus className="w-3.5 h-3.5 text-text-muted" />
                Unstage File
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = fileMenu.file.path;
                  setFileMenu(null);
                  handleStage([target]);
                }}
                className="w-full px-3 py-1.5 text-left text-xs text-text-main hover:bg-bg-hover flex items-center gap-2 transition-colors"
              >
                <IconPlus className="w-3.5 h-3.5 text-text-muted" />
                Stage File
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                const target = fileMenu.file.path;
                setFileMenu(null);
                const ok = await copyToClipboard(target);
                if (ok) addToast('Copied file path', 'info', 1500);
              }}
              className="w-full px-3 py-1.5 text-left text-xs text-text-main hover:bg-bg-hover flex items-center gap-2 transition-colors"
            >
              <IconCopy className="w-3.5 h-3.5 text-text-muted" />
              Copy Path
            </button>

            {!fileMenu.staged && (
              <>
                <div className="h-px bg-border-main my-1" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const target = fileMenu.file;
                    setFileMenu(null);
                    handleDiscard(target);
                  }}
                  className="w-full px-3 py-1.5 text-left text-xs text-danger hover:bg-danger/10 flex items-center gap-2 transition-colors"
                >
                  <IconUndo className="w-3.5 h-3.5" />
                  {fileMenu.file.status === 'U' ? 'Delete Untracked File' : 'Discard Changes'}
                </button>
              </>
            )}
          </div>
        );
      })()}
    </div>
  );
};

export default CommitBox;
