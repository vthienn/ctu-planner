import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, Info, RefreshCw } from 'lucide-react';
import { EASE_OUT } from './animate-ui/primitives';

export function EstimateBadge({ label = 'Ước tính' }: { label?: string }) {
  return (
    <span
      className="inline-flex items-center rounded-[7px] border px-2 py-0.5 text-[11.5px] font-semibold"
      style={{
        backgroundColor: 'var(--warning-soft)',
        borderColor: 'var(--warning-border)',
        color: 'var(--warning)',
      }}
    >
      {label}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryAction?: ReactNode;
}) {
  return (
    <div
      className="rounded-[16px] border p-7 text-left"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--hairline)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">{title}</h2>
      <p className="mt-1.5 max-w-[60ch] text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
        {description}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="h-10 rounded-[10px] px-4 text-[13.5px] font-semibold text-white"
            style={{
              background: 'var(--btn-primary-bg)',
              boxShadow: 'var(--btn-primary-shadow)',
            }}
          >
            {actionLabel}
          </button>
        ) : null}
        {secondaryAction}
      </div>
    </div>
  );
}

export function StaticLoadingPlaceholder({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="h-12 rounded-[12px]"
          style={{ backgroundColor: 'var(--bg-raised)' }}
        />
      ))}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
  retryLabel = 'Thử lại',
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
      className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-[13px]"
      style={{
        backgroundColor: 'var(--negative-soft)',
        borderColor: 'var(--negative-border)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--negative)' }} strokeWidth={1.7} />
        <span className="leading-relaxed">{message}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-8.5 items-center gap-1.5 rounded-[9px] border px-3 text-[12.5px] font-semibold hover:bg-[var(--bg-raised)]"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline-strong)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.7} />
          {retryLabel}
        </button>
      ) : null}
    </motion.div>
  );
}

export function InfoBanner({ children }: { children: ReactNode }) {
  return (
    <div
      className="flex items-start gap-2.5 rounded-[14px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--hairline)',
        boxShadow: 'var(--shadow-xs)',
      }}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.7} />
      <div className="min-w-0 flex-1 leading-relaxed">{children}</div>
    </div>
  );
}
