'use client';

import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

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

interface ToastTimer {
  timeoutId: number | null;
  startedAt: number;
  remainingMs: number;
  hovered: boolean;
  focused: boolean;
}

type PauseReason = 'hovered' | 'focused';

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
  const timersRef = useRef(new Map<number, ToastTimer>());

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer?.timeoutId !== null && timer?.timeoutId !== undefined) {
      window.clearTimeout(timer.timeoutId);
    }
    timersRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scheduleDismiss = useCallback((id: number, delayMs: number) => {
    const timer = timersRef.current.get(id);
    if (!timer) return;
    timer.remainingMs = delayMs;
    timer.startedAt = Date.now();
    timer.timeoutId = window.setTimeout(() => dismiss(id), delayMs);
  }, [dismiss]);

  const setInteraction = useCallback((id: number, reason: PauseReason, active: boolean) => {
    const timer = timersRef.current.get(id);
    if (!timer || timer[reason] === active) return;

    const wasPaused = timer.hovered || timer.focused;
    timer[reason] = active;
    const isPaused = timer.hovered || timer.focused;

    if (!wasPaused && isPaused) {
      if (timer.timeoutId !== null) window.clearTimeout(timer.timeoutId);
      timer.timeoutId = null;
      timer.remainingMs = Math.max(0, timer.remainingMs - (Date.now() - timer.startedAt));
      setToasts((prev) => prev.map((toast) => (
        toast.id === id ? { ...toast, paused: true, remainingMs: timer.remainingMs } : toast
      )));
    } else if (wasPaused && !isPaused) {
      setToasts((prev) => prev.map((toast) => (toast.id === id ? { ...toast, paused: false } : toast)));
      scheduleDismiss(id, timer.remainingMs);
    }
  }, [scheduleDismiss]);

  const showToast = useCallback((toast: ToastInput) => {
    const id = nextIdRef.current++;
    if (timersRef.current.size >= 4) {
      const oldestId = timersRef.current.keys().next().value;
      if (oldestId !== undefined) dismiss(oldestId);
    }
    timersRef.current.set(id, {
      timeoutId: null,
      startedAt: Date.now(),
      remainingMs: TOAST_DURATION_MS,
      hovered: false,
      focused: false,
    });
    setToasts((prev) => [...prev, { ...toast, id, remainingMs: TOAST_DURATION_MS, paused: false }]);
    scheduleDismiss(id, TOAST_DURATION_MS);
  }, [dismiss, scheduleDismiss]);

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

          return (
            <div
              key={toast.id}
              data-testid="toast-item"
              onMouseEnter={() => setInteraction(toast.id, 'hovered', true)}
              onMouseLeave={() => setInteraction(toast.id, 'hovered', false)}
              onFocusCapture={() => setInteraction(toast.id, 'focused', true)}
              onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setInteraction(toast.id, 'focused', false);
                }
              }}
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
                  data-paused={toast.paused}
                  className={`toast-progress-bar h-full ${style.barClass}`}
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
