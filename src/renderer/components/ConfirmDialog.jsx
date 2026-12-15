import React, { useEffect, useRef } from 'react';
import useRepoStore from '../store/repoStore';

const ConfirmDialog = () => {
  const confirmState = useRepoStore((s) => s.confirmState);
  const resolveConfirm = useRepoStore((s) => s.resolveConfirm);
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (confirmState && !dialog.open) {
      dialog.showModal();
    } else if (!confirmState && dialog.open) {
      dialog.close();
    }
  }, [confirmState]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    const accepted = dialog?.returnValue === 'confirm';
    if (dialog) dialog.returnValue = '';
    if (useRepoStore.getState().confirmState) {
      resolveConfirm(accepted);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="gd-confirm-title"
      onClose={handleClose}
      className="gd-dialog w-[380px]"
    >
      {confirmState && (
        <form method="dialog" className="p-4 space-y-3">
          <div className="space-y-1">
            <h1 id="gd-confirm-title" className="text-sm font-semibold text-text-main">
              {confirmState.title}
            </h1>
            <p className="text-xs text-text-secondary leading-relaxed whitespace-pre-wrap break-words">
              {confirmState.message}
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="submit"
              value="cancel"
              autoFocus={Boolean(confirmState.danger)}
              className="px-3 py-1.5 text-xs font-medium rounded border border-border-main bg-bg-main hover:bg-bg-hover text-text-main transition-colors"
            >
              {confirmState.cancelLabel || 'Cancel'}
            </button>
            <button
              type="submit"
              value="confirm"
              autoFocus={!confirmState.danger}
              className={`px-3 py-1.5 text-xs font-medium rounded text-white transition-colors ${
                confirmState.danger
                  ? 'bg-danger hover:opacity-90'
                  : 'bg-primary hover:bg-primary-hover'
              }`}
            >
              {confirmState.confirmLabel || 'Confirm'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
};

export default ConfirmDialog;
