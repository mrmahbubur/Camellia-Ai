import React from 'react';
import { AlertTriangle, X, ShieldCheck, ArrowRight } from 'lucide-react';
import { ModelCatalogItem } from '../types/chat';

interface PaidModelConfirmModalProps {
  isOpen: boolean;
  model: ModelCatalogItem | null;
  onConfirm: () => void;
  onSwitchToFree?: () => void;
  onCancel: () => void;
  is3DView?: boolean;
}

export const PaidModelConfirmModal: React.FC<PaidModelConfirmModalProps> = ({
  isOpen,
  model,
  onConfirm,
  onSwitchToFree,
  onCancel,
  is3DView = false
}) => {
  if (!isOpen || !model) return null;

  const isPaid = model.pricingTier === 'paid';
  const tierLabel = isPaid ? 'Paid API model' : 'Price not verified';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 ${
        is3DView ? '' : 'backdrop-blur-xs'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="paid-confirm-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-5 sm:p-6 space-y-4 text-[var(--text)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 id="paid-confirm-title" className="text-base font-semibold tracking-tight">
                Confirm paid model request
              </h2>
              <p className="text-xs text-[var(--muted)]">
                {model.name} · {model.provider} · {tierLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel paid model request"
            className="p-2 rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-xs sm:text-sm text-[var(--text)]/90 leading-relaxed space-y-2 border-y border-[var(--border)] py-3.5">
          <p>
            This request will be processed by <strong className="text-[var(--text)] capitalize">{model.provider}</strong>{' '}
            using <strong className="text-[var(--text)]">{model.name}</strong> ({model.pricingNote}).
          </p>
          <p className="text-xs text-[var(--muted)]">
            API usage may incur charges to the app owner account. Camellia never silently routes free selections to paid models.
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>

          {onSwitchToFree && (
            <button
              type="button"
              onClick={onSwitchToFree}
              className="px-4 py-2 rounded-xl text-xs font-medium border border-[var(--accent)]/30 text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Use Free Model</span>
            </button>
          )}

          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>Continue &amp; Send</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
