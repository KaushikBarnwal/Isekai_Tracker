import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type ToastType = 'success' | 'error';

interface ToastState {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);
  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    const id = Date.now();
    setToast({ id, message, type });
    timerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div className="fixed top-16 right-4 z-50 max-w-sm w-[calc(100%-2rem)] sm:w-auto pointer-events-auto">
          <div
            role={toast.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`rpg-panel p-4 border-2 shadow-2xl flex items-start gap-3 ${
              toast.type === 'success' ? 'border-emerald-600' : 'border-rose-600'
            }`}
          >
            <span className="text-base flex-shrink-0" aria-hidden="true">
              {toast.type === 'success' ? '✨' : '⚠️'}
            </span>
            <p
              className={`text-xs sm:text-sm font-medium leading-snug flex-1 break-words ${
                toast.type === 'success' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-xs rpg-muted hover:rpg-heading flex-shrink-0 cursor-pointer px-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
