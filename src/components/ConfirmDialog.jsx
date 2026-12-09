import { useEffect, useRef } from 'react';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  const cancelBtnRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!open) {
      previousFocusRef.current?.focus?.();
      previousFocusRef.current = null;
      return undefined;
    }
    previousFocusRef.current = document.activeElement;
    cancelBtnRef.current?.focus?.();

    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) onCancel?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const isDanger = tone === 'danger';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-sidebar/55"
      onClick={() => !loading && onCancel?.()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg shadow-xl flex flex-col gap-gutter-md transition-all duration-surface-enter"
      >
        <div className="flex items-start gap-gutter-sm">
          <span
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              isDanger
                ? 'bg-error-container text-on-error-container'
                : 'bg-warning-container text-on-warning-container'
            }`}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-title-md">
              {isDanger ? 'delete_outline' : 'warning'}
            </span>
          </span>
          <div className="min-w-0">
            <h2 id="confirm-dialog-title" className="font-headline text-headline-md text-on-surface">
              {title}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant mt-1">{message}</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-gutter-md py-gutter-sm rounded font-label text-label-lg shadow-sm transition-opacity disabled:opacity-50 ${
              isDanger
                ? 'bg-error text-on-error hover:opacity-95'
                : 'bg-primary text-on-primary hover:opacity-95'
            }`}
          >
            {loading ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
