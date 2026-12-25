import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { Check, Moon, RefreshCw, Sun } from 'lucide-react';
import {
  DUR_BASE,
  DUR_FAST,
  EASE_OUT,
  SPRING_UI,
  useEffectiveReducedMotion,
} from './animate-ui/primitives';

/**
 * [A7] Per-Digit Mechanical Odometer (inspired by 21st.dev Sliding Number)
 * Only the digits that actually changed roll vertically on a 1ch tabular-nums rail,
 * while unchanged leading digits & decimal separators remain completely stationary.
 */
export function MechanicalOdometer({
  value,
  decimals = 2,
  className = '',
  color,
}: {
  value: number;
  decimals?: number;
  className?: string;
  color?: string;
}) {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
  const formatted = decimals > 0 ? safe.toFixed(decimals) : String(Math.round(safe));
  const reduced = useEffectiveReducedMotion();
  const chars = formatted.split('');

  if (reduced) {
    return (
      <span className={`font-mono-num tabular-nums inline-flex ${className}`} style={{ color }}>
        {formatted}
      </span>
    );
  }

  return (
    <span
      className={`font-mono-num tabular-nums inline-flex items-baseline leading-none ${className}`}
      style={{ color }}
      aria-label={formatted}
    >
      {chars.map((ch, idx) => {
        const isDigit = ch >= '0' && ch <= '9';
        if (!isDigit) {
          return (
            <span key={`sep-${idx}`} aria-hidden="true" className="inline-block px-[0.5px]">
              {ch}
            </span>
          );
        }
        const digit = Number(ch);
        return (
          <span
            key={`col-${chars.length - idx}`}
            aria-hidden="true"
            className="relative inline-block h-[1.08em] w-[1ch] overflow-hidden align-baseline"
          >
            <motion.span
              className="flex flex-col items-center will-change-transform"
              initial={false}
              animate={{ y: `${-digit * 10}%` }}
              transition={SPRING_UI}
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <span key={n} className="flex h-[1.08em] w-[1ch] items-center justify-center leading-none">
                  {n}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

/**
 * Clean Academic GPA Band Meter (replaces crowded 40-tick gauge)
 * Shows GPA position along the 0.00–4.00 CTU classification rail with crisp markers at
 * Khá (2.50), Giỏi (3.20), and Xuất sắc (3.60), plus optional simulation delta highlight.
 */
export function GpaBandMeter({
  value,
  baseValue,
  hasSimulation = false,
}: {
  value: number;
  baseValue?: number;
  hasSimulation?: boolean;
}) {
  const clamped = Math.max(0, Math.min(4, Number.isFinite(value) ? value : 0));
  const clampedBase =
    baseValue !== undefined && Number.isFinite(baseValue)
      ? Math.max(0, Math.min(4, baseValue))
      : clamped;
  const reduced = useEffectiveReducedMotion();

  const pct = (clamped / 4) * 100;
  const basePct = (clampedBase / 4) * 100;
  const activeColor =
    clamped >= 3.6
      ? 'var(--teal)'
      : clamped >= 3.2
      ? 'var(--accent)'
      : clamped >= 2.5
      ? 'var(--positive)'
      : 'var(--warning)';

  const markers = [
    { v: 2.5, label: '2.5' },
    { v: 3.2, label: '3.2' },
    { v: 3.6, label: '3.6' },
  ];

  return (
    <div className="mt-3 space-y-1.5" aria-hidden="true">
      <div
        className="relative h-2 w-full overflow-visible rounded-full"
        style={{ backgroundColor: 'var(--bg-raised)' }}
      >
        {/* Main progress fill */}
        <motion.div
          className="h-full origin-left rounded-full"
          initial={reduced ? false : { scaleX: 0 }}
          animate={{ scaleX: pct / 100 }}
          transition={reduced ? { duration: 0 } : SPRING_UI}
          style={{ width: '100%', backgroundColor: activeColor }}
        />

        {/* Optional base marker when simulating What-If */}
        {hasSimulation && Math.abs(clamped - clampedBase) >= 0.01 ? (
          <span
            className="absolute top-1/2 h-3 w-[2px] -translate-y-1/2 rounded-full"
            style={{
              left: `${basePct}%`,
              backgroundColor: 'var(--text-muted)',
            }}
          />
        ) : null}

        {/* Classification threshold ticks (2.5 / 3.2 / 3.6) */}
        {markers.map((m) => (
          <span
            key={m.v}
            className="absolute top-0 h-full w-[1.5px]"
            style={{
              left: `${(m.v / 4) * 100}%`,
              backgroundColor: 'var(--bg-card)',
              opacity: 0.9,
            }}
          />
        ))}

        {/* Precision thumb dot */}
        <motion.span
          initial={false}
          animate={{ left: `${pct}%` }}
          transition={reduced ? { duration: 0 } : SPRING_UI}
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-xs"
          style={{
            backgroundColor: activeColor,
            borderColor: 'var(--bg-card)',
          }}
        />
      </div>

      <div className="font-mono-num relative h-3.5 text-[10px] font-semibold text-[var(--text-muted)]">
        <span className="absolute left-0">0.0</span>
        {markers.map((m) => {
          const reached = clamped + 1e-6 >= m.v;
          return (
            <span
              key={`lbl-${m.v}`}
              style={{
                left: `${(m.v / 4) * 100}%`,
                color: reached ? activeColor : 'var(--text-muted)',
              }}
              className="absolute -translate-x-1/2"
            >
              {m.label}
            </span>
          );
        })}
        <span className="absolute right-0">4.0</span>
      </div>
    </div>
  );
}

/**
 * [A4] 4-Segment Degree Partition Bar (inspired by 21st.dev Partition Bar)
 * Splits total graduation credits (e.g. 168 TC) into 4 true-proportion semantic segments separated by 3px gaps:
 * 1. GPA-bearing earned credits
 * 2. Condition (*) & Exempt (M) earned credits
 * 3. In-progress current semester credits
 * 4. Remaining credits
 */
export interface PartitionSegment {
  id: string;
  label: string;
  credits: number;
  color: string;
  striped?: boolean;
}

export function DegreePartitionBar({
  segments,
  totalRequired,
}: {
  segments: PartitionSegment[];
  totalRequired: number;
}) {
  const reduced = useEffectiveReducedMotion();
  const safeTotal = Math.max(1, totalRequired);

  return (
    <div className="space-y-2.5">
      <div
        className="flex h-3.5 w-full items-center gap-[3px] overflow-hidden rounded-full p-[2px]"
        style={{ backgroundColor: 'var(--bg-raised)' }}
        role="img"
        aria-label="Phân vùng cấu trúc tín chỉ tốt nghiệp"
      >
        {segments.map((seg, idx) => {
          if (seg.credits <= 0) return null;
          const pct = Math.max(1.8, (seg.credits / safeTotal) * 100);
          return (
            <motion.div
              key={seg.id}
              initial={reduced ? false : { scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: DUR_BASE + 0.14, delay: 0.05 + idx * 0.05, ease: EASE_OUT }
              }
              title={`${seg.label}: ${seg.credits} TC (${Math.round((seg.credits / safeTotal) * 100)}%)`}
              className="h-full origin-left rounded-full"
              style={{
                width: `${pct}%`,
                backgroundColor: seg.color,
                backgroundImage: seg.striped
                  ? 'repeating-linear-gradient(-45deg, rgba(255,255,255,0.26) 0px, rgba(255,255,255,0.26) 4px, transparent 4px, transparent 8px)'
                  : undefined,
              }}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {segments.map((seg) => {
          const pct = Math.round((seg.credits / safeTotal) * 100);
          return (
            <div
              key={`leg-${seg.id}`}
              className="flex items-center justify-between gap-2 rounded-[10px] border px-2.5 py-1.5 text-[11.5px]"
              style={{ backgroundColor: 'var(--bg-card-subtle)', borderColor: 'var(--hairline)' }}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                  style={{
                    backgroundColor: seg.color,
                    backgroundImage: seg.striped
                      ? 'repeating-linear-gradient(-45deg, rgba(255,255,255,0.35) 0px, rgba(255,255,255,0.35) 2px, transparent 2px, transparent 4px)'
                      : undefined,
                  }}
                />
                <span className="truncate font-medium text-[var(--text-secondary)]">{seg.label}</span>
              </span>
              <span className="font-mono-num shrink-0 font-bold text-[var(--text-primary)]">
                {seg.credits} <span className="font-normal text-[var(--text-muted)]">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * [A5] Dual-Layer Glide Pill Tabs (inspired by 21st.dev Microkit Glide Pill Tabs)
 * Combines a primary active spring pill with a second ghost pointer-hover pill that glides
 * beneath adjacent tabs before clicking.
 */
export interface GlideTabOption<T extends string> {
  id: T;
  label: ReactNode;
  icon?: ReactNode;
}

export function GlidePillTabs<T extends string>({
  groupId,
  options,
  value,
  onChange,
  ariaLabel,
  variant = 'surface',
  size = 'md',
}: {
  groupId: string;
  options: Array<GlideTabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  variant?: 'surface' | 'solid';
  size?: 'sm' | 'md';
}) {
  const [hoveredId, setHoveredId] = useState<T | null>(null);
  const reduced = useEffectiveReducedMotion();

  return (
    <LayoutGroup id={groupId}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        onMouseLeave={() => setHoveredId(null)}
        className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-[12px] border p-1"
        style={{ backgroundColor: 'var(--bg-raised)', borderColor: 'var(--hairline)' }}
      >
        {options.map((opt) => {
          const active = value === opt.id;
          const hovered = hoveredId === opt.id && !active;
          const isSolid = variant === 'solid';

          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onMouseEnter={() => setHoveredId(opt.id)}
              onFocus={() => setHoveredId(opt.id)}
              onClick={() => onChange(opt.id)}
              className={`relative inline-flex items-center gap-1.5 rounded-[9px] transition-colors ${
                size === 'sm' ? 'h-7.5 px-2.5 text-[12px]' : 'h-8 px-3.5 text-[13px]'
              }`}
              style={{
                color: active
                  ? isSolid
                    ? '#FFFFFF'
                    : 'var(--accent)'
                  : hovered
                  ? 'var(--text-primary)'
                  : 'var(--text-muted)',
                fontWeight: active ? 600 : 500,
              }}
            >
              {hovered ? (
                <motion.span
                  layoutId={reduced ? undefined : `${groupId}-ghost-pill`}
                  transition={reduced ? { duration: 0 } : { duration: DUR_FAST, ease: EASE_OUT }}
                  className="pointer-events-none absolute inset-0 rounded-[9px]"
                  style={{ backgroundColor: 'var(--bg-hover)' }}
                />
              ) : null}

              {active ? (
                <motion.span
                  layoutId={reduced ? undefined : `${groupId}-active-pill`}
                  transition={reduced ? { duration: 0 } : SPRING_UI}
                  className="pointer-events-none absolute inset-0 rounded-[9px]"
                  style={{
                    backgroundColor: isSolid ? 'var(--nav-active-bg)' : 'var(--bg-card)',
                    border: isSolid ? 'none' : '1px solid var(--hairline)',
                  }}
                />
              ) : null}

              {opt.icon ? <span className="relative z-10 inline-flex shrink-0">{opt.icon}</span> : null}
              <span className="relative z-10 whitespace-nowrap">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

/**
 * [A8] 6-Day Horizon Workload Strip (inspired by 21st.dev Horizon Chart)
 * Visualizes daily period density (Mon..Sat) in a compact 6-cell heat strip:
 * 0 periods = empty, 1-3 = light, 4-6 = medium, 7+ = high density.
 */
export function HorizonWorkloadStrip({
  periodsByWeekday,
}: {
  periodsByWeekday: Record<number, number>;
}) {
  const days = [
    { d: 2, label: 'T2' },
    { d: 3, label: 'T3' },
    { d: 4, label: 'T4' },
    { d: 5, label: 'T5' },
    { d: 6, label: 'T6' },
    { d: 7, label: 'T7' },
  ];

  return (
    <div className="inline-flex items-center gap-1" aria-label="Mật độ tiết học Thứ 2 đến Thứ 7">
      {days.map(({ d, label }) => {
        const count = periodsByWeekday[d] ?? 0;
        let bg = 'var(--bg-raised)';
        let fg = 'var(--text-muted)';
        let border = 'var(--hairline)';
        if (count >= 7) {
          bg = 'var(--nav-active-bg)';
          fg = '#FFFFFF';
          border = 'var(--nav-active-bg)';
        } else if (count >= 4) {
          bg = 'var(--accent-soft)';
          fg = 'var(--accent)';
          border = 'var(--accent-border)';
        } else if (count >= 1) {
          bg = 'var(--pastel-emerald-bg)';
          fg = 'var(--pastel-emerald-fg)';
          border = 'var(--pastel-emerald-border)';
        }

        return (
          <div
            key={d}
            title={`${label}: ${count} tiết`}
            className="font-mono-num flex h-7 w-7 flex-col items-center justify-center rounded-[7px] border leading-none"
            style={{ backgroundColor: bg, color: fg, borderColor: border }}
          >
            <span className="text-[9px] font-semibold opacity-80">{label}</span>
            <span className="mt-0.5 text-[10px] font-bold">{count}</span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Sleek Icon-Only Sun-Moon Theme Toggle (no "SÁNG"/"TỐI" text, buttery spring swap)
 */
export function ArcSunMoonToggle({
  isDark,
  onToggle,
  ariaLabel,
}: {
  isDark: boolean;
  onToggle: () => void;
  ariaLabel: string;
}) {
  const reduced = useEffectiveReducedMotion();
  const smoothSpring = { type: 'spring' as const, stiffness: 320, damping: 28, mass: 0.85 };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={onToggle}
      className="relative inline-flex h-7 w-[48px] shrink-0 items-center rounded-full border p-0.5 transition-colors"
      style={{
        backgroundColor: isDark ? 'var(--accent-soft)' : 'var(--bg-raised)',
        borderColor: isDark ? 'var(--accent-border)' : 'var(--hairline-strong)',
      }}
    >
      {/* Subtle inactive guide icons */}
      <span className="pointer-events-none flex w-full items-center justify-between px-1.5">
        <Sun
          className="h-3 w-3 transition-opacity duration-200"
          style={{ color: '#F59E0B', opacity: isDark ? 0.5 : 0 }}
          strokeWidth={1.9}
        />
        <Moon
          className="h-3 w-3 transition-opacity duration-200"
          style={{ color: 'var(--text-muted)', opacity: isDark ? 0 : 0.55 }}
          strokeWidth={1.9}
        />
      </span>

      {/* Smooth sliding puck with rotating Sun/Moon crossfade */}
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ x: isDark ? 20 : 0 }}
        transition={reduced ? { duration: 0 } : smoothSpring}
        className="pointer-events-none absolute left-0.5 flex h-5.5 w-5.5 items-center justify-center rounded-full shadow-xs"
        style={{ backgroundColor: isDark ? 'var(--accent)' : '#FFFFFF' }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="moon"
              initial={reduced ? false : { rotate: -60, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { rotate: 60, opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="inline-flex"
            >
              <Moon className="h-3.5 w-3.5 text-white" strokeWidth={2} />
            </motion.span>
          ) : (
            <motion.span
              key="sun"
              initial={reduced ? false : { rotate: 60, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { rotate: -60, opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="inline-flex"
            >
              <Sun className="h-3.5 w-3.5 text-amber-500" strokeWidth={2} />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.span>
    </button>
  );
}

/**
 * [Top Today #1 Adaptation] 5-Phase State-Machine Sync Pill (pure DOM + CSS transforms)
 * Replaces generic spinner text with crisp multi-phase academic parsing states during sync.
 */
const SYNC_PHASES_VI = [
  'Kết nối Sổ Điểm Sync...',
  'Đọc bảng điểm D5050A0...',
  'Tách môn (*) & Miễn (M)...',
  'Đối chiếu KHHT 168 TC...',
];

const SYNC_PHASES_EN = [
  'Connecting Sổ Điểm Sync...',
  'Reading D5050A0 transcript...',
  'Separating (*) & Exempt (M)...',
  'Verifying 168-cr curriculum...',
];

export function SyncStateMachinePill({
  syncStatus,
  lang,
  idleLabel,
  onClick,
}: {
  syncStatus: 'idle' | 'syncing' | 'error' | 'done';
  lang: 'vi' | 'en';
  idleLabel: string;
  onClick: () => void;
}) {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [justDone, setJustDone] = useState(false);
  const reduced = useEffectiveReducedMotion();

  useEffect(() => {
    if (syncStatus === 'syncing') {
      setPhaseIdx(0);
      const id = window.setInterval(() => {
        setPhaseIdx((i) => (i + 1) % SYNC_PHASES_VI.length);
      }, 650);
      return () => window.clearInterval(id);
    }
    if (syncStatus === 'done') {
      setJustDone(true);
      const id = window.setTimeout(() => setJustDone(false), 2400);
      return () => window.clearTimeout(id);
    }
  }, [syncStatus]);

  const phases = lang === 'en' ? SYNC_PHASES_EN : SYNC_PHASES_VI;
  const activeText =
    syncStatus === 'syncing'
      ? phases[phaseIdx]!
      : justDone
      ? lang === 'en'
        ? 'Synced & Verified'
        : 'Đã khớp quy chế'
      : idleLabel;

  return (
    <button
      type="button"
      disabled={syncStatus === 'syncing'}
      onClick={onClick}
      className="relative inline-flex h-9 items-center gap-1.5 overflow-hidden rounded-[10px] px-3 sm:px-3.5 text-[12.5px] sm:text-[13px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-85"
      style={{
        background: justDone ? 'var(--positive)' : 'var(--btn-primary-bg)',
        boxShadow: 'var(--btn-primary-shadow)',
      }}
    >
      {justDone ? (
        <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
      ) : (
        <RefreshCw
          className={`h-3.5 w-3.5 shrink-0 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
          strokeWidth={1.85}
        />
      )}

      <span className="hidden xs:inline sm:inline">
        {reduced ? (
          <span>{activeText}</span>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={activeText}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.14, ease: EASE_OUT }}
              className="inline-block whitespace-nowrap"
            >
              {activeText}
            </motion.span>
          </AnimatePresence>
        )}
      </span>
    </button>
  );
}
