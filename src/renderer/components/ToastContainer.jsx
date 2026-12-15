import React, { useState } from 'react';
import useRepoStore from '../store/repoStore';
import { copyToClipboard } from '../utils/helpers';
import { IconCheck, IconAlert, IconX, IconCopy } from './Icons';

const TYPE_STYLES = {
  success: 'border-success/40 bg-bg-card text-text-main',
  error: 'border-danger/50 bg-bg-card text-text-main',
  warning: 'border-warning/50 bg-bg-card text-text-main',
  info: 'border-info/40 bg-bg-card text-text-main',
};

const ICON_COLORS = {
  success: 'text-success',
  error: 'text-danger',
  warning: 'text-warning',
  info: 'text-info',
};

const ToastItem = ({ toast, onDismiss }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(toast.message);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    }
  };

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto flex items-start gap-2 w-80 max-w-[90vw] px-3 py-2 rounded-md border shadow-lg animate-in ${TYPE_STYLES[toast.type] || TYPE_STYLES.info}`}
    >
      <span className={`mt-0.5 ${ICON_COLORS[toast.type] || ICON_COLORS.info}`}>
        {toast.type === 'success' ? <IconCheck /> : <IconAlert />}
      </span>
      <p className="flex-1 text-xs leading-snug text-text-main break-words select-text font-mono">
        {toast.message}
      </p>
      <div className="flex items-center gap-0.5 shrink-0">
        {toast.type === 'error' && (
          <button
            type="button"
            onClick={handleCopy}
            className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-main"
            title={copied ? 'Copied' : 'Copy error'}
            aria-label="Copy error message"
          >
            {copied ? <IconCheck className="w-3 h-3 text-success" /> : <IconCopy className="w-3 h-3" />}
          </button>
        )}
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          className="p-1 rounded hover:bg-bg-hover text-text-muted hover:text-text-main"
          aria-label="Dismiss notification"
        >
          <IconX className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

const ToastContainer = () => {
  const toasts = useRepoStore((s) => s.toasts);
  const dismissToast = useRepoStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-8 right-3 z-[200] flex flex-col gap-1.5 pointer-events-none"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
};

export default ToastContainer;
