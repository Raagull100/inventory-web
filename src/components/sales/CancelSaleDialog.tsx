'use client';

import { useEffect, useRef, useState } from 'react';

interface CancelSaleDialogProps {
  readonly open: boolean;
  readonly saleNumber: string;
  readonly loading: boolean;
  readonly error: string | null;
  readonly onConfirm: (reason: string) => void;
  readonly onCancel: () => void;
}

export function CancelSaleDialog({ open, saleNumber, loading, error, onConfirm, onCancel }: Readonly<CancelSaleDialogProps>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute('open', '');
      }
      reasonRef.current?.focus();
    } else if (!open && dialog.open) {
      try {
        dialog.close();
      } catch {
        dialog.removeAttribute('open');
      }
      setReason('');
    }
  }, [open]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    onConfirm(reason.trim());
  }

  return (
    <dialog
      ref={dialogRef}
      data-testid="cancel-sale-dialog-backdrop"
      aria-labelledby="cancel-sale-title"
      onCancel={(event) => { event.preventDefault(); if (!loading) onCancel(); }}
      className="fixed inset-0 z-50 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg border-0 bg-transparent p-0 text-inherit backdrop:bg-[var(--dialog-backdrop)]"
    >
      {open && (
        <form onSubmit={submit} className="card-surface max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 shadow-2xl space-y-4">
          <div>
            <h2 id="cancel-sale-title" className="text-base font-semibold">Cancel {saleNumber}?</h2>
            <p className="mt-1 text-sm text-text-muted">This restores the sold quantities to stock and records cancellation movements. This action cannot be undone.</p>
          </div>
          {error && <p role="alert" data-testid="cancel-sale-error" className="rounded-xl border border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] p-3 text-sm text-accent-coral">{error}</p>}
          <label className="block space-y-1.5 text-xs font-medium text-text-muted">
            Reason <span className="font-normal">(optional)</span>
            <textarea ref={reasonRef} id="cancel-sale-reason" data-testid="cancel-sale-reason" aria-describedby="cancel-sale-reason-count" rows={3} maxLength={500} disabled={loading} value={reason} onChange={(event) => setReason(event.target.value)} className="w-full resize-y rounded-xl border border-border-subtle bg-input-bg px-3 py-2 text-sm text-text-primary outline-none placeholder:text-text-muted focus:border-accent-yellow disabled:cursor-not-allowed disabled:opacity-60" placeholder="Add a reason for the audit trail" />
            <span id="cancel-sale-reason-count" className="block text-right text-[11px]">{reason.length}/500 characters</span>
          </label>
          <div className="flex justify-end gap-2.5 border-t border-border-subtle pt-4">
            <button type="button" data-testid="cancel-sale-dismiss" disabled={loading} onClick={onCancel} className="rounded-xl border border-border-subtle bg-input-bg px-4 py-2 text-sm disabled:opacity-50">Keep Sale</button>
            <button type="submit" data-testid="cancel-sale-confirm" disabled={loading} className="rounded-xl border border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] px-4 py-2 text-sm font-semibold text-accent-coral disabled:opacity-50">{loading ? 'Cancelling…' : 'Cancel Sale'}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
