import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { emitParticlesFromElement } from './particles';

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 36,
  mass: 0.8,
};

export const SPRING_GENTLE = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 30,
  mass: 0.9,
};

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const SPRING_NUMBER = {
  type: 'spring' as const,
  stiffness: 145,
  damping: 24,
  mass: 1.0,
};

export const PROGRESS_EASE = [0.12, 0.92, 0.24, 1] as const;

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function RollingDigit({ digit }: { digit: number }) {
  return (
    <span
      className="relative inline-block overflow-hidden align-top"
      style={{ height: '1em', lineHeight: '1em', width: '0.62em' }}
      aria-hidden="true"
    >
      <motion.span
        className="flex flex-col items-center"
        animate={{ y: `${-digit * 10}%` }}
        transition={SPRING_NUMBER}
        style={{ height: '10em' }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="block" style={{ height: '1em', lineHeight: '1em' }}>
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/**
 * Animate UI SlidingNumber — smooth, deliberate odometer-style rolling digit transition.
 */
export function SlidingNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  animateOnMount = false,
  className = '',
  style,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  animateOnMount?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const safe = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState(animateOnMount ? 0 : safe);

  useEffect(() => {
    if (!animateOnMount) {
      setDisplayValue(safe);
      return;
    }
    const id = window.setTimeout(() => setDisplayValue(safe), 90);
    return () => window.clearTimeout(id);
  }, [safe, animateOnMount]);

  const formatted = decimals > 0 ? displayValue.toFixed(decimals) : String(Math.round(displayValue));
  const fullText = `${prefix}${decimals > 0 ? safe.toFixed(decimals) : String(Math.round(safe))}${suffix}`;

  return (
    <span
      className={`font-mono-num inline-flex items-baseline ${className}`}
      style={style}
      aria-label={fullText}
    >
      {prefix ? <span>{prefix}</span> : null}
      {formatted.split('').map((ch, idx) => {
        if (ch >= '0' && ch <= '9') {
          return <RollingDigit key={`d-${idx}-${formatted.length}`} digit={Number(ch)} />;
        }
        return (
          <span key={`c-${idx}`} aria-hidden="true" style={{ lineHeight: '1em' }}>
            {ch}
          </span>
        );
      })}
      {suffix ? <span>{suffix}</span> : null}
    </span>
  );
}

/**
 * Physics-inertial progress bar: waits briefly after mount, launches smoothly fast,
 * then decelerates cleanly to exact value without overshooting.
 */
export function AnimatedProgress({
  percent,
  color = 'var(--accent)',
  height = 12,
  delay = 0.2,
  ariaLabel,
}: {
  percent: number;
  color?: string;
  height?: number;
  delay?: number;
  ariaLabel?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const trackRef = useRef<HTMLDivElement>(null);
  const hasSettledRef = useRef(false);

  return (
    <div
      ref={trackRef}
      className="relative w-full overflow-hidden rounded-full"
      style={{ height, backgroundColor: 'var(--bg-raised)' }}
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        className="relative h-full overflow-hidden rounded-full"
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.95, delay, ease: PROGRESS_EASE }}
        onAnimationComplete={() => {
          if (clamped < 3 || hasSettledRef.current) return;
          hasSettledRef.current = true;
          emitParticlesFromElement(trackRef.current, 'settle', clamped / 100, 0.5);
        }}
        style={{ backgroundColor: color }}
      >
        {/* Silk Sheen Sweep gliding seamlessly along the filled bar as it expands */}
        <motion.span
          aria-hidden="true"
          initial={{ x: '-110%', opacity: 0.7 }}
          animate={{ x: '240%', opacity: [0, 0.85, 0] }}
          transition={{ duration: 0.95, delay, ease: PROGRESS_EASE }}
          className="pointer-events-none absolute inset-y-0 w-1/2"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.48) 50%, transparent 100%)',
          }}
        />
      </motion.div>
    </div>
  );
}

/**
 * Shared layoutId sliding highlight pill (MotionHighlight primitive).
 */
export function MotionHighlightPill({
  layoutId,
  className = '',
  style,
}: {
  layoutId: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={SPRING_SNAPPY}
      className={`pointer-events-none absolute inset-0 ${className}`}
      style={style}
    />
  );
}

/**
 * Spring Modal with backdrop fade & subtle blur.
 */
export function AnimatedModal({
  open,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  maxWidth = 560,
  children,
}: {
  open: boolean;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  maxWidth?: number;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          onClick={onClose}
        >
          <motion.div
            key="modal-content"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={SPRING_SNAPPY}
            className="w-full rounded-[16px] border p-6"
            style={{
              maxWidth,
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--hairline-strong)',
              boxShadow: 'var(--shadow-float)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Right-side Spring Drawer (used for Component Score Drawer).
 */
export function AnimatedDrawer({
  open,
  onClose,
  ariaLabel,
  maxWidth = 460,
  children,
}: {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  maxWidth?: number;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          onClick={onClose}
        >
          <motion.div
            key="drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_GENTLE}
            className="flex h-full w-full flex-col border-l p-6 overflow-y-auto"
            style={{
              maxWidth,
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--hairline-strong)',
              boxShadow: 'var(--shadow-float)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Stagger container & item (40ms stagger for Overview cards & Roadmap terms).
 */
export function StaggerContainer({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.06 } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  className = '',
  style,
  children,
}: {
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.32, ease: EASE_OUT },
        },
      }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}
