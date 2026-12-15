import React, { useState, useEffect, useMemo, useRef } from 'react';
import useRepoStore from '../store/repoStore';
import useGit from '../hooks/useGit';
import { buildIgnoreSuggestions, matchesIgnorePattern } from '../utils/helpers';
import { IconX, IconPlus, IconTrash, IconSearch, IconAlert, IconCheck } from './Icons';

const COMMON_PRESETS = [
  { pattern: '*.log', label: '*.log', category: 'Type' },
  { pattern: '*.tmp', label: '*.tmp', category: 'Type' },
  { pattern: '.DS_Store', label: '.DS_Store', category: 'File' },
  { pattern: '.env', label: '.env', category: 'File' },
  { pattern: '.env.local', label: '.env.local', category: 'File' },
  { pattern: 'node_modules/', label: 'node_modules/', category: 'Folder' },
  { pattern: 'dist/', label: 'dist/', category: 'Folder' },
  { pattern: 'build/', label: 'build/', category: 'Folder' },
  { pattern: 'coverage/', label: 'coverage/', category: 'Folder' },
];

const IgnoreModal = () => {
  const target = useRepoStore((s) => s.ignoreModalTarget);
  const closeIgnoreModal = useRepoStore((s) => s.closeIgnoreModal);
  const status = useRepoStore((s) => s.status);
  const addToast = useRepoStore((s) => s.addToast);

  const { readGitignore, addToGitignore, removeFromGitignore } = useGit();

  const dialogRef = useRef(null);
  const [view, setView] = useState('add'); // 'add' | 'manage'
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exists, setExists] = useState(false);
  const [existingPatterns, setExistingPatterns] = useState([]);
  const [selected, setSelected] = useState([]);
  const [customInput, setCustomInput] = useState('');
  const [customAdded, setCustomAdded] = useState([]);
  const [untrack, setUntrack] = useState(true);
  const [manageFilter, setManageFilter] = useState('');
  const [error, setError] = useState(null);

  const file = target?.mode === 'mark' ? target.file : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (target && !dialog.open) {
      setError(null);
      setCustomInput('');
      setCustomAdded([]);
      setManageFilter('');
      setUntrack(true);
      setView(target.mode === 'manage' ? 'manage' : 'add');

      // Pre-select individual file when opened from a specific file
      if (target.mode === 'mark' && target.file?.path) {
        const clean = target.file.path.replace(/\\/g, '/').replace(/^\/+/, '');
        setSelected([clean]);
      } else {
        setSelected([]);
      }

      setLoading(true);
      readGitignore()
        .then((res) => {
          if (res?.success) {
            setExists(Boolean(res.data?.exists));
            const patterns = Array.isArray(res.data?.patterns) ? res.data.patterns : [];
            setExistingPatterns(patterns);
            // Uncheck pre-selected file if already in .gitignore
            if (target.mode === 'mark' && target.file?.path) {
              const clean = target.file.path.replace(/\\/g, '/').replace(/^\/+/, '');
              if (patterns.includes(clean)) setSelected([]);
            }
          } else {
            setError(res?.error || 'Failed to read .gitignore');
          }
        })
        .finally(() => setLoading(false));

      dialog.showModal();
    } else if (!target && dialog.open) {
      dialog.close();
    }
  }, [target, readGitignore]);

  const existingSet = useMemo(() => new Set(existingPatterns), [existingPatterns]);

  // All changed files currently reported by git status
  const allChangedFiles = useMemo(() => {
    if (!status) return [];
    const seen = new Set();
    const list = [];
    for (const f of status.staged || []) {
      if (!seen.has(f.path)) {
        seen.add(f.path);
        list.push({ path: f.path, tracked: true });
      }
    }
    for (const f of status.unstaged || []) {
      if (!seen.has(f.path)) {
        seen.add(f.path);
        list.push({ path: f.path, tracked: f.status !== 'U' });
      }
    }
    return list;
  }, [status]);

  const suggestions = useMemo(
    () => (file?.path ? buildIgnoreSuggestions(file.path) : { files: [], types: [], folders: [] }),
    [file?.path]
  );

  // Tracked files matched by currently checked patterns (for optional git rm --cached)
  const matchingTrackedPaths = useMemo(() => {
    if (selected.length === 0) return [];
    return allChangedFiles
      .filter((f) => f.tracked && selected.some((pat) => matchesIgnorePattern(f.path, pat)))
      .map((f) => f.path);
  }, [allChangedFiles, selected]);

  const countMatches = (pattern) =>
    allChangedFiles.filter((f) => matchesIgnorePattern(f.path, pattern)).length;

  const togglePattern = (pattern) => {
    if (existingSet.has(pattern)) return;
    setSelected((prev) =>
      prev.includes(pattern) ? prev.filter((p) => p !== pattern) : [...prev, pattern]
    );
  };

  const handleAddCustom = (e) => {
    if (e) e.preventDefault();
    setError(null);
    const trimmed = customInput.trim().replace(/\\/g, '/');
    if (!trimmed) return;
    if (existingSet.has(trimmed)) {
      setError(`"${trimmed}" is already in .gitignore`);
      return;
    }
    if (!customAdded.includes(trimmed)) {
      setCustomAdded((prev) => [...prev, trimmed]);
    }
    if (!selected.includes(trimmed)) {
      setSelected((prev) => [...prev, trimmed]);
    }
    setCustomInput('');
  };

  const handleQuickAddSingle = async (pattern) => {
    setError(null);
    setSaving(true);
    try {
      const res = await addToGitignore([pattern]);
      if (res?.success) {
        setExists(true);
        setExistingPatterns(res.data?.patterns || []);
        setCustomInput('');
        if (res.data?.added?.length > 0) {
          addToast(`Added "${res.data.added[0]}" to .gitignore`, 'success', 2200);
        } else {
          addToast(`"${pattern}" is already in .gitignore`, 'info', 2200);
        }
      } else {
        setError(res?.error || 'Failed to update .gitignore');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitSelected = async (e) => {
    e.preventDefault();
    setError(null);
    if (selected.length === 0) return;

    setSaving(true);
    try {
      const res = await addToGitignore(selected, {
        untrackPaths: untrack ? matchingTrackedPaths : [],
      });
      if (res?.success) {
        const addedCount = res.data?.added?.length || 0;
        const untrackedCount = res.data?.untracked || 0;
        const parts = [];
        if (addedCount > 0) parts.push(`Added ${addedCount} rule${addedCount === 1 ? '' : 's'} to .gitignore`);
        if (untrackedCount > 0) parts.push(`untracked ${untrackedCount} file${untrackedCount === 1 ? '' : 's'}`);
        addToast(parts.join(' & ') || 'Rules already present', addedCount > 0 || untrackedCount > 0 ? 'success' : 'info', 2800);
        closeIgnoreModal();
      } else {
        setError(res?.error || 'Failed to update .gitignore');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveRule = async (pattern) => {
    setError(null);
    setSaving(true);
    try {
      const res = await removeFromGitignore(pattern);
      if (res?.success) {
        setExistingPatterns(res.data?.patterns || []);
        addToast(`Removed "${pattern}" from .gitignore`, 'info', 2200);
      } else {
        setError(res?.error || 'Failed to remove rule');
      }
    } finally {
      setSaving(false);
    }
  };

  const filteredExisting = useMemo(() => {
    const q = manageFilter.trim().toLowerCase();
    if (!q) return existingPatterns;
    return existingPatterns.filter((p) => p.toLowerCase().includes(q));
  }, [existingPatterns, manageFilter]);

  const availablePresets = useMemo(
    () => COMMON_PRESETS.filter((p) => !existingSet.has(p.pattern)),
    [existingSet]
  );

  const renderOptionGroup = (title, items) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted px-0.5">
          {title}
        </div>
        <div className="bg-bg-main border border-border-main rounded-md divide-y divide-border-main/60 overflow-hidden">
          {items.map((item) => {
            const alreadyIgnored = existingSet.has(item.pattern);
            const checked = alreadyIgnored || selected.includes(item.pattern);
            const matchCount = countMatches(item.pattern);

            return (
              <label
                key={item.pattern}
                className={`flex items-center gap-2 px-2.5 py-1.5 text-xs transition-colors ${
                  alreadyIgnored
                    ? 'opacity-60 cursor-default bg-bg-panel'
                    : 'cursor-pointer hover:bg-bg-hover/60'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={alreadyIgnored}
                  onChange={() => togglePattern(item.pattern)}
                  className="shrink-0 rounded border-border-strong"
                />
                <span className="font-mono text-[11.5px] text-text-main truncate flex-1">
                  {item.label}
                </span>
                {matchCount > 0 && !alreadyIgnored && (
                  <span className="text-[10px] font-mono text-warning bg-warning/10 px-1.5 py-0.5 rounded shrink-0">
                    {matchCount} changed
                  </span>
                )}
                {alreadyIgnored ? (
                  <span className="text-[10px] font-mono text-success flex items-center gap-0.5 shrink-0">
                    <IconCheck className="w-2.5 h-2.5" />
                    ignored
                  </span>
                ) : (
                  <span className="text-[10.5px] text-text-muted shrink-0 hidden sm:inline">
                    {item.hint}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="gd-ignore-title"
      onClose={() => {
        if (useRepoStore.getState().ignoreModalTarget) closeIgnoreModal();
      }}
      className="gd-dialog w-[490px] max-h-[82vh]"
    >
      {/* Header */}
      <div className="h-10 px-3 border-b border-border-main bg-bg-panel flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h1 id="gd-ignore-title" className="text-xs font-semibold text-text-main font-mono shrink-0">
            .gitignore
          </h1>
          <div className="flex items-center bg-bg-main border border-border-main rounded p-0.5">
            <button
              type="button"
              onClick={() => setView('add')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                view === 'add' ? 'bg-bg-card text-text-main shadow-sm' : 'text-text-muted hover:text-text-main'
              }`}
            >
              Add Rules
            </button>
            <button
              type="button"
              onClick={() => setView('manage')}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                view === 'manage' ? 'bg-bg-card text-text-main shadow-sm' : 'text-text-muted hover:text-text-main'
              }`}
            >
              Active ({existingPatterns.length})
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={closeIgnoreModal}
          className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-main"
          aria-label="Close .gitignore dialog"
        >
          <IconX className="w-3.5 h-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="p-8 flex items-center justify-center gap-2 text-xs text-text-muted">
          <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span>Reading .gitignore…</span>
        </div>
      ) : view === 'add' ? (
        <form onSubmit={handleSubmitSelected} className="flex flex-col min-h-0 flex-1">
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {!exists && (
              <div className="text-[11px] text-text-muted bg-bg-panel border border-border-main rounded px-2.5 py-1.5">
                No <code className="font-mono">.gitignore</code> file exists yet — saving will create one at the repo root.
              </div>
            )}

            {file?.path && (
              <>
                {renderOptionGroup('Individual File', suggestions.files)}
                {renderOptionGroup('File Type', suggestions.types)}
                {renderOptionGroup('Folder', suggestions.folders)}
              </>
            )}

            {/* Custom pattern input */}
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted px-0.5">
                Custom Pattern
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustom();
                    }
                  }}
                  placeholder="*.log, logs/, secret.json, !.env.example"
                  aria-label="Custom ignore pattern"
                  className="flex-1 h-7 px-2.5 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={handleAddCustom}
                  disabled={!customInput.trim()}
                  className="h-7 px-2.5 rounded border border-border-main bg-bg-main hover:bg-bg-hover disabled:opacity-45 text-xs font-medium text-text-main flex items-center gap-1"
                >
                  <IconPlus className="w-3 h-3" />
                  Mark
                </button>
              </div>
              {customAdded.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {customAdded.map((pat) => (
                    <label
                      key={pat}
                      className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-primary-soft border border-primary/30 text-[11px] font-mono text-text-main cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selected.includes(pat)}
                        onChange={() => togglePattern(pat)}
                      />
                      <span>{pat}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Common presets when adding generally */}
            {!file?.path && availablePresets.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted px-0.5">
                  Common Types & Folders
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availablePresets.map((preset) => {
                    const active = selected.includes(preset.pattern);
                    return (
                      <button
                        key={preset.pattern}
                        type="button"
                        onClick={() => togglePattern(preset.pattern)}
                        className={`px-2 py-1 rounded border text-[11px] font-mono transition-colors ${
                          active
                            ? 'bg-primary-soft border-primary text-primary'
                            : 'bg-bg-main border-border-main text-text-secondary hover:bg-bg-hover hover:text-text-main'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Untrack option when rules match tracked files */}
            {matchingTrackedPaths.length > 0 && (
              <label className="flex items-start gap-2 px-2.5 py-2 rounded bg-warning/10 border border-warning/30 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={untrack}
                  onChange={(e) => setUntrack(e.target.checked)}
                  className="mt-0.5 shrink-0"
                />
                <span className="text-[11px] leading-snug text-text-main">
                  Stop tracking <strong>{matchingTrackedPaths.length}</strong> already-tracked matching file{matchingTrackedPaths.length === 1 ? '' : 's'} (<code className="font-mono text-[10.5px]">git rm --cached</code>). Files stay safely on disk.
                </span>
              </label>
            )}

            {error && (
              <div className="px-2.5 py-1.5 rounded bg-danger/10 border border-danger/30 text-[11px] text-danger flex items-center gap-1.5">
                <IconAlert className="w-3 h-3 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="px-3.5 py-2.5 border-t border-border-main bg-bg-panel flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] font-mono text-text-muted">
              {selected.length} rule{selected.length === 1 ? '' : 's'} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeIgnoreModal}
                className="h-7 px-3 rounded border border-border-main bg-bg-main hover:bg-bg-hover text-xs text-text-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || selected.length === 0}
                className="h-7 px-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-45 text-white text-xs font-medium transition-colors"
              >
                {saving
                  ? 'Saving…'
                  : `Add ${selected.length || ''} Rule${selected.length === 1 ? '' : 's'}`.trim()}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="flex flex-col min-h-0 flex-1">
          {/* Quick add bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (customInput.trim()) handleQuickAddSingle(customInput.trim());
            }}
            className="p-2.5 border-b border-border-main flex items-center gap-1.5 shrink-0"
          >
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="Add file, *.ext, or folder/…"
              aria-label="Add ignore rule"
              className="flex-1 h-7 px-2.5 bg-bg-input border border-border-main rounded text-xs font-mono text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={saving || !customInput.trim()}
              className="h-7 px-2.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-45 text-white text-xs font-medium flex items-center gap-1"
            >
              <IconPlus className="w-3 h-3" />
              Add
            </button>
          </form>

          {existingPatterns.length > 6 && (
            <div className="px-2.5 pt-2 shrink-0">
              <div className="relative">
                <IconSearch className="w-3 h-3 text-text-muted absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={manageFilter}
                  onChange={(e) => setManageFilter(e.target.value)}
                  placeholder="Filter rules…"
                  aria-label="Filter .gitignore rules"
                  className="w-full h-7 pl-6 pr-2 bg-bg-input border border-border-main rounded text-[11px] text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="mx-2.5 mt-2 px-2.5 py-1.5 rounded bg-danger/10 border border-danger/30 text-[11px] text-danger flex items-center gap-1.5 shrink-0">
              <IconAlert className="w-3 h-3 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-[140px]">
            {filteredExisting.length === 0 ? (
              <div className="py-6 text-center text-xs text-text-muted">
                {existingPatterns.length === 0
                  ? 'No active rules in .gitignore yet.'
                  : 'No matching rules.'}
              </div>
            ) : (
              <div className="bg-bg-main border border-border-main rounded-md divide-y divide-border-main/60 overflow-hidden">
                {filteredExisting.map((pat) => (
                  <div
                    key={pat}
                    className="group flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs hover:bg-bg-hover/50 transition-colors"
                  >
                    <span className="font-mono text-[11.5px] text-text-main truncate">{pat}</span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleRemoveRule(pat)}
                      className="p-1 rounded text-text-muted hover:text-danger hover:bg-danger/10 opacity-70 group-hover:opacity-100 focus-visible:opacity-100 shrink-0 transition-opacity"
                      title={`Remove "${pat}"`}
                      aria-label={`Remove ${pat} from .gitignore`}
                    >
                      <IconTrash className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="px-3.5 py-2 border-t border-border-main bg-bg-panel flex items-center justify-end shrink-0">
            <button
              type="button"
              onClick={closeIgnoreModal}
              className="h-7 px-3 rounded border border-border-main bg-bg-main hover:bg-bg-hover text-xs text-text-secondary"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
};

export default IgnoreModal;
