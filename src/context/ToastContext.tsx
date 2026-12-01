'use client';

import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastInput {
  readonly type: ToastType;
  readonly message: string;
}

interface ToastRecord extends ToastInput {
  id: number;
  remainingMs: number;
  paused: boolean;
}

interface ToastContextValue {
  readonly showToast: (toast: ToastInput) => void;
}

interface ToastProviderProps {
  readonly children: React.ReactNode;
}

const TOAST_ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
} satisfies Record<ToastType, typeof Info>;

const TOAST_DURATION_MS = 4000;
const TICK_MS = 50;

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const TOAST_STYLES: Record<
  ToastType,
  { container: string; iconClass: string; barClass: string }
> = {
  success: {
    container:
      'bg-[var(--badge-mint-bg)] text-[var(--badge-mint-text)] border-[var(--badge-mint-border)]',
    iconClass: 'text-[var(--badge-mint-text)]',
    barClass: 'bg-[var(--badge-mint-text)]',
  },
  error: {
    container:
      'bg-[var(--badge-coral-bg)] text-accent-coral border-[var(--badge-coral-border)]',
    iconClass: 'text-accent-coral',
    barClass: 'bg-accent-coral',
  },
  info: {
    container:
      'bg-[var(--badge-yellow-bg)] text-[var(--badge-yellow-text)] border-[var(--badge-yellow-border)]',
    iconClass: 'text-[var(--badge-yellow-text)]',
    barClass: 'bg-[var(--badge-yellow-text)]',
  },
};

export function ToastProvider({ children }: Readonly<ToastProviderProps>) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setPaused = useCallback((id: number, paused: boolean) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, paused } : t)));
  }, []);

  useEffect(() => {
    if (toasts.length === 0) {
      return;
    }

    const interval = window.setInterval(() => {
      setToasts((prev) =>
        prev
          .map((t) =>
            t.paused ? t : { ...t, remainingMs: Math.max(0, t.remainingMs - TICK_MS) }
          )
          .filter((t) => t.remainingMs > 0)
      );
    }, TICK_MS);

    return () => window.clearInterval(interval);
  }, [toasts.length]);

  const showToast = useCallback((toast: ToastInput) => {
    const id = nextIdRef.current++;
    setToasts((prev) => [
      ...prev.slice(-3),
      { ...toast, id, remainingMs: TOAST_DURATION_MS, paused: false },
    ]);
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        data-testid="toast-container"
        aria-live="polite"
        className="fixed top-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type];
          const Icon = TOAST_ICONS[toast.type];
          const pct = Math.max(0, Math.min(100, (toast.remainingMs / TOAST_DURATION_MS) * 100));

          return (
            <div
              key={toast.id}
              data-testid="toast-item"
              onMouseEnter={() => setPaused(toast.id, true)}
              onMouseLeave={() => setPaused(toast.id, false)}
              className={`pointer-events-auto rounded-xl border shadow-xl overflow-hidden ${style.container}`}
            >
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${style.iconClass}`} />
                  <output className="text-xs font-semibold leading-snug">{toast.message}</output>
                </div>
                <button
                  type="button"
                  data-testid="toast-close"
                  aria-label="Dismiss notification"
                  onClick={() => dismiss(toast.id)}
                  className="shrink-0 hover:underline cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="h-1 w-full bg-surface">
                <div
                  data-testid="toast-progress"
                  className={`h-full transition-[width] duration-75 ease-linear ${style.barClass}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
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
