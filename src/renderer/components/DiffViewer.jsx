import React, { useMemo, useState, useEffect } from 'react';
import useRepoStore from '../store/repoStore';
import { parseUnifiedDiff, copyToClipboard } from '../utils/helpers';
import { IconCopy, IconCheck, IconWrap, IconPlus, IconMinus, IconUndo, IconEyeOff } from './Icons';

const DiffViewer = ({
  diffText,
  filePath,
  badge,
  loading = false,
  emptyTitle = 'Select a file to inspect diff',
  emptySubtitle = 'Click any changed file on the left',
  onStage,
  onUnstage,
  onDiscard,
  onIgnore,
  compact = false,
}) => {
  const defaultWrap = useRepoStore((s) => s.settings.diffWrap);
  const [wrap, setWrap] = useState(Boolean(defaultWrap));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setWrap(Boolean(defaultWrap));
  }, [defaultWrap]);

  const parsedFiles = useMemo(() => parseUnifiedDiff(diffText), [diffText]);

  const totals = useMemo(
    () =>
      parsedFiles.reduce(
        (acc, f) => ({
          additions: acc.additions + f.additions,
          deletions: acc.deletions + f.deletions,
        }),
        { additions: 0, deletions: 0 }
      ),
    [parsedFiles]
  );

  const handleCopyDiff = async () => {
    if (!diffText) return;
    const ok = await copyToClipboard(diffText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-text-muted">
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span>Loading diff…</span>
        </div>
      </div>
    );
  }

  if (!filePath && !diffText) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-6 select-none text-text-muted">
        <p className="text-xs font-medium text-text-secondary">{emptyTitle}</p>
        <p className="text-[11px] mt-1">{emptySubtitle}</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col min-w-0 bg-bg-main">
      {/* Compact diff header bar */}
      <div className="h-9 shrink-0 px-3 border-b border-border-main bg-bg-panel flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {badge && (
            <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-bg-card border border-border-main text-text-secondary shrink-0">
              {badge}
            </span>
          )}
          <span
            className="text-xs font-mono text-text-main truncate"
            title={filePath || ''}
          >
            {filePath || 'Diff'}
          </span>
          {(totals.additions > 0 || totals.deletions > 0) && (
            <span className="text-[11px] font-mono shrink-0 flex items-center gap-1.5">
              {totals.additions > 0 && <span className="text-success">+{totals.additions}</span>}
              {totals.deletions > 0 && <span className="text-danger">-{totals.deletions}</span>}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onStage && (
            <button
              type="button"
              onClick={onStage}
              className="h-6 px-2 rounded text-[11px] font-medium bg-bg-card border border-border-main hover:bg-primary-soft hover:text-primary hover:border-primary/40 flex items-center gap-1 transition-colors"
              title="Stage file"
            >
              <IconPlus className="w-3 h-3" />
              Stage
            </button>
          )}
          {onUnstage && (
            <button
              type="button"
              onClick={onUnstage}
              className="h-6 px-2 rounded text-[11px] font-medium bg-bg-card border border-border-main hover:bg-bg-hover flex items-center gap-1 transition-colors"
              title="Unstage file"
            >
              <IconMinus className="w-3 h-3" />
              Unstage
            </button>
          )}
          {onDiscard && (
            <button
              type="button"
              onClick={onDiscard}
              className="h-6 px-2 rounded text-[11px] font-medium bg-bg-card border border-border-main hover:bg-danger/10 hover:text-danger hover:border-danger/40 flex items-center gap-1 transition-colors"
              title="Discard changes"
            >
              <IconUndo className="w-3 h-3" />
              Discard
            </button>
          )}
          {onIgnore && (
            <button
              type="button"
              onClick={onIgnore}
              className="h-6 w-6 rounded text-text-muted hover:text-text-main hover:bg-bg-hover flex items-center justify-center transition-colors"
              title="Add to .gitignore…"
              aria-label="Add file to .gitignore"
            >
              <IconEyeOff className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setWrap((w) => !w)}
            className={`h-6 w-6 rounded flex items-center justify-center transition-colors ${
              wrap ? 'bg-primary-soft text-primary' : 'text-text-muted hover:text-text-main hover:bg-bg-hover'
            }`}
            title="Toggle line wrap"
            aria-label="Toggle line wrap"
            aria-pressed={wrap}
          >
            <IconWrap className="w-3.5 h-3.5" />
          </button>
          {diffText && (
            <button
              type="button"
              onClick={handleCopyDiff}
              className="h-6 w-6 rounded text-text-muted hover:text-text-main hover:bg-bg-hover flex items-center justify-center transition-colors"
              title={copied ? 'Copied' : 'Copy diff'}
              aria-label="Copy diff"
            >
              {copied ? <IconCheck className="w-3.5 h-3.5 text-success" /> : <IconCopy className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Diff body */}
      <div className="flex-1 min-h-0 overflow-auto font-mono text-[11.5px] leading-[1.55]">
        {parsedFiles.length === 0 ? (
          <div className="p-6 text-xs text-text-muted text-center">
            {diffText ? (
              <pre className="text-left font-mono text-[11.5px] text-text-secondary whitespace-pre-wrap break-words bg-bg-card border border-border-main rounded p-3">
                {diffText}
              </pre>
            ) : (
              'No textual diff available for this file.'
            )}
          </div>
        ) : (
          parsedFiles.map((file, fileIdx) => (
            <div key={`${file.newPath || file.oldPath}-${fileIdx}`} className={fileIdx > 0 ? 'border-t border-border-main mt-2' : ''}>
              {parsedFiles.length > 1 && (
                <div className="sticky top-0 z-10 px-3 py-1 bg-bg-sidebar border-b border-border-main text-[11px] font-semibold text-text-secondary flex items-center justify-between">
                  <span className="truncate">{file.newPath || file.oldPath}</span>
                  <span className="flex items-center gap-1.5 text-[10px] shrink-0">
                    {file.additions > 0 && <span className="text-success">+{file.additions}</span>}
                    {file.deletions > 0 && <span className="text-danger">-{file.deletions}</span>}
                  </span>
                </div>
              )}

              {file.binary ? (
                <div className="p-4 text-xs text-text-muted italic">
                  Binary file changed — preview unavailable.
                </div>
              ) : file.hunks.length === 0 ? (
                <div className="p-4 text-xs text-text-muted italic">
                  File metadata changed or empty file (no line changes).
                </div>
              ) : (
                <table className={`w-full border-collapse ${wrap ? 'table-fixed' : ''}`}>
                  <tbody>
                    {file.hunks.map((hunk, hunkIdx) => (
                      <React.Fragment key={hunkIdx}>
                        <tr className="diff-line-hunk">
                          <td colSpan={3} className="px-3 py-0.5 text-[10.5px] select-none border-y border-border-main/60">
                            {hunk.header}
                          </td>
                        </tr>
                        {hunk.lines.map((line, lineIdx) => {
                          const rowClass =
                            line.type === 'add'
                              ? 'diff-line-add'
                              : line.type === 'del'
                                ? 'diff-line-del'
                                : '';
                          const gutterClass =
                            line.type === 'add'
                              ? 'diff-gutter-add text-success'
                              : line.type === 'del'
                                ? 'diff-gutter-del text-danger'
                                : 'text-text-muted/70';
                          const sign = line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' ';

                          return (
                            <tr key={lineIdx} className={rowClass}>
                              {!compact && (
                                <td className={`w-10 px-1.5 text-right select-none tabular-nums align-top text-[10.5px] border-r border-border-main/40 ${gutterClass}`}>
                                  {line.oldNum ?? ''}
                                </td>
                              )}
                              <td className={`w-10 px-1.5 text-right select-none tabular-nums align-top text-[10.5px] border-r border-border-main/40 ${gutterClass}`}>
                                {line.newNum ?? line.oldNum ?? ''}
                              </td>
                              <td
                                className={`px-2 align-top select-text ${
                                  wrap ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'
                                } ${line.type === 'meta' ? 'text-text-muted italic' : 'text-text-main'}`}
                              >
                                <span
                                  className={`inline-block w-3 select-none ${
                                    line.type === 'add'
                                      ? 'text-success'
                                      : line.type === 'del'
                                        ? 'text-danger'
                                        : 'text-transparent'
                                  }`}
                                >
                                  {sign}
                                </span>
                                {line.content}
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default DiffViewer;
