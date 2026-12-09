import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ToastContext = createContext(null);

const TONE_STYLES = {
  success: {
    container: 'bg-surface-container-lowest border-approved text-on-surface',
    badge: 'bg-success-container text-on-success-container',
    icon: 'check_circle',
  },
  warning: {
    container: 'bg-surface-container-lowest border-warning text-on-surface',
    badge: 'bg-warning-container text-on-warning-container',
    icon: 'warning',
  },
  error: {
    container: 'bg-surface-container-lowest border-risk text-on-surface',
    badge: 'bg-error-container text-on-error-container',
    icon: 'error',
  },
  info: {
    container: 'bg-surface-container-lowest border-primary text-on-surface',
    badge: 'bg-primary-container text-on-primary-container',
    icon: 'info',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, { type = 'info', duration = 4000, title } = {}) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type, title }]);
      if (duration > 0) {
        setTimeout(() => dismissToast(id), duration);
      }
      return id;
    },
    [dismissToast]
  );

  const value = useMemo(
    () => ({
      showToast,
      dismissToast,
      success: (msg, opts) => showToast(msg, { ...opts, type: 'success' }),
      warning: (msg, opts) => showToast(msg, { ...opts, type: 'warning' }),
      error: (msg, opts) => showToast(msg, { ...opts, type: 'error' }),
      info: (msg, opts) => showToast(msg, { ...opts, type: 'info' }),
    }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-gutter-sm max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const style = TONE_STYLES[toast.type] || TONE_STYLES.info;
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-gutter-sm p-gutter-md rounded-lg border shadow-md transition-all duration-surface-enter ease-surface-enter ${style.container}`}
            >
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${style.badge}`}
                aria-hidden="true"
              >
                <span className="material-symbols-outlined text-title-md">{style.icon}</span>
              </span>
              <div className="flex-1 min-w-0">
                {toast.title && (
                  <p className="font-label text-label-md text-on-surface">{toast.title}</p>
                )}
                <p className="font-body text-body-md text-on-surface-variant">{toast.message}</p>
              </div>
              <button
                type="button"
                aria-label="Close notification"
                onClick={() => dismissToast(toast.id)}
                className="inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
