'use client';

import { AlertTriangle } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly destructive?: boolean;
  readonly loading?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Yes',
  cancelLabel = 'No',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: Readonly<ConfirmDialogProps>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        previousFocusRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        try {
          dialog.showModal();
        } catch {
          // Keep the dialog visible in DOM implementations without showModal support.
          dialog.setAttribute('open', '');
        }
      }
      cancelBtnRef.current?.focus();
      return;
    }

    if (dialog.open) {
      try {
        dialog.close();
      } catch {
        dialog.removeAttribute('open');
      }
    }
    previousFocusRef.current?.focus();
    previousFocusRef.current = null;
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables.at(-1);
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      data-testid="confirm-dialog-backdrop"
      aria-labelledby="confirm-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onCancel();
      }}
      className="fixed inset-0 z-50 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md border-0 bg-transparent p-0 text-inherit backdrop:bg-[var(--dialog-backdrop)] backdrop:backdrop-blur-[2px]"
    >
      {open && (
        <div
          aria-labelledby="confirm-dialog-title"
          data-testid="confirm-dialog"
          className="card-surface w-full p-6 shadow-2xl space-y-4"
        >
          <div className="flex items-start gap-3">
            <div
              className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${
                destructive
                  ? 'bg-[var(--badge-coral-bg)] border-[var(--badge-coral-border)] text-accent-coral'
                  : 'bg-[var(--badge-yellow-bg)] border-[var(--badge-yellow-border)] text-[var(--badge-yellow-text)]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 id="confirm-dialog-title" className="text-base font-semibold text-text-primary">
                {title}
              </h3>
              <p className="text-sm text-text-muted mt-1">{message}</p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              ref={cancelBtnRef}
              type="button"
              data-testid="confirm-dialog-no"
              disabled={loading}
              onClick={onCancel}
              className="rounded-xl border border-border-subtle bg-input-bg px-4 py-2 text-xs font-semibold text-text-primary hover:bg-surface-hover transition cursor-pointer disabled:cursor-not-allowed"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              data-testid="confirm-dialog-yes"
              disabled={loading}
              onClick={onConfirm}
              className={`rounded-xl px-4 py-2 text-xs font-semibold border transition cursor-pointer disabled:cursor-not-allowed ${
                destructive
                  ? 'bg-[var(--badge-coral-bg)] text-accent-coral border-[var(--badge-coral-border)]'
                  : 'btn-primary border-transparent'
              }`}
            >
              {loading ? 'Processing...' : confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
