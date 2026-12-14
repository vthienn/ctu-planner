import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, Info, RefreshCw } from 'lucide-react';
import { EASE_OUT } from './animate-ui/primitives';

export function EstimateBadge({ label = 'Ước tính' }: { label?: string }) {
  return (
    <span
      className="inline-flex items-center rounded-[6px] px-2 py-0.5 text-[12px] font-medium"
      style={{
        backgroundColor: 'var(--warning-soft)',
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
      className="rounded-[12px] border p-8 text-left"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--hairline)',
      }}
    >
      <h2 className="text-[16px] font-medium text-[var(--text-primary)]">{title}</h2>
      <p className="mt-2 max-w-[60ch] text-[14px] text-[var(--text-secondary)]">{description}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="h-10 rounded-[8px] px-4 text-[14px] font-medium transition-colors"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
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

/**
 * Static loading placeholder — strictly no shimmer or animate-pulse (design.md §5.11).
 */
export function StaticLoadingPlaceholder({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Đang tải dữ liệu">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="h-10 rounded-[8px]"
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
      initial={{ opacity: 0, y: -10, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.99 }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
      className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border px-4 py-3 text-[13px]"
      style={{
        backgroundColor: 'var(--negative-soft)',
        borderColor: 'var(--negative)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-start gap-2">
        <motion.span
          initial={{ rotate: 0 }}
          animate={{ rotate: [0, -10, 10, -5, 0] }}
          transition={{ duration: 0.42, delay: 0.08 }}
          className="mt-0.5 inline-flex shrink-0"
        >
          <AlertTriangle className="h-4 w-4" style={{ color: 'var(--negative)' }} strokeWidth={1.5} />
        </motion.span>
        <span>{message}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-3 text-[13px] font-medium"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--hairline-strong)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
          {retryLabel}
        </button>
      ) : null}
    </motion.div>
  );
}

export function InfoBanner({ children }: { children: ReactNode }) {
  return (
    <div
      className="flex items-start gap-2.5 rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--hairline)',
      }}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
