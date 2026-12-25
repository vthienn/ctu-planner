import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion } from 'motion/react';
import { usePlannerStore } from '../../store';

/**
 * Unified Academic Precision Motion System
 * Matches packages/ui-tokens/tokens.css:
 * - --dur-fast: 140ms | --dur-base: 220ms | --dur-enter: 360ms | --dur-page: 420ms
 * - --ease-out: cubic-bezier(0.22, 1, 0.36, 1) | --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)
 * - Spring: stiffness 260, damping 28, mass 0.9
 * - Transform & opacity only (never animate width/height/top/left/box-shadow).
 */
export const DUR_FAST = 0.14;
export const DUR_MODAL_EXIT = 0.15;
export const DUR_MODAL_ENTER = 0.2;
export const DUR_BASE = 0.22;
export const DUR_ENTER = 0.36;
export const DUR_PAGE = 0.42;

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;

export const SPRING_UI = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 28,
  mass: 0.9,
};

export const SPRING_SNAPPY = SPRING_UI;
export const SPRING_GENTLE = SPRING_UI;

/**
 * Respects BOTH OS `prefers-reduced-motion` AND the in-app Reduced Motion switch.
 */
export function useEffectiveReducedMotion(): boolean {
  const appReduced = usePlannerStore((s) => s.reducedMotion);
  const osReduced = useReducedMotion();
  return Boolean(appReduced || osReduced);
}

/**
 * Counts from 0 ONCE when entering the viewport (`animateOnMount`), then smoothly tweens
 * subsequent interactive value updates (e.g. What-If GPA simulation).
 * Always uses `tabular-nums` on a single text node so zero layout shift ever occurs.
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
  const reduced = useEffectiveReducedMotion();
  const spanRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(spanRef, { once: true, amount: 0.2 });
  const hasCountedRef = useRef(!animateOnMount);
  const motionVal = useMotionValue(animateOnMount && !reduced ? 0 : safe);

  const formatNum = useCallback(
    (n: number) => (decimals > 0 ? n.toFixed(decimals) : String(Math.round(n))),
    [decimals]
  );

  const [text, setText] = useState<string>(() =>
    formatNum(animateOnMount && !reduced ? 0 : safe)
  );

  useEffect(() => {
    const unsub = motionVal.on('change', (latest) => {
      setText(formatNum(latest));
    });
    return unsub;
  }, [motionVal, formatNum]);

  useEffect(() => {
    if (reduced) {
      hasCountedRef.current = true;
      motionVal.jump(safe);
      setText(formatNum(safe));
      return;
    }

    if (!hasCountedRef.current) {
      if (!inView) return;
      hasCountedRef.current = true;
      const controls = animate(motionVal, safe, {
        duration: DUR_PAGE,
        ease: EASE_OUT,
      });
      return () => controls.stop();
    }

    const controls = animate(motionVal, safe, {
      duration: DUR_BASE,
      ease: EASE_OUT,
    });
    return () => controls.stop();
  }, [safe, inView, reduced, motionVal, formatNum]);

  const fullText = `${prefix}${formatNum(safe)}${suffix}`;

  return (
    <span
      ref={spanRef}
      className={`font-mono-num tabular-nums inline-flex items-baseline ${className}`}
      style={style}
      aria-label={fullText}
    >
      {prefix ? <span>{prefix}</span> : null}
      <span>{text}</span>
      {suffix ? <span>{suffix}</span> : null}
    </span>
  );
}

/**
 * 60fps GPU-composited progress bar using `scaleX` only.
 * Starts from 0 after data loads/enters view, decelerating smoothly with spring inertia.
 */
export function AnimatedProgress({
  percent,
  color = 'var(--accent)',
  height = 10,
  delay = 0.06,
  ariaLabel,
}: {
  percent: number;
  color?: string;
  height?: number;
  delay?: number;
  ariaLabel?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const reduced = useEffectiveReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const inView = useInView(trackRef, { once: true, amount: 0.15 });
  const targetScale = clamped / 100;

  return (
    <div
      ref={trackRef}
      className="relative w-full overflow-hidden rounded-full"
      style={{ height, backgroundColor: 'var(--bg-raised)' }}
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        className="h-full w-full origin-left rounded-full will-change-transform"
        initial={reduced ? false : { scaleX: 0 }}
        animate={{ scaleX: reduced || inView ? targetScale : 0 }}
        transition={
          reduced
            ? { duration: 0 }
            : {
                ...SPRING_UI,
                delay,
              }
        }
        style={{ background: color }}
      />
    </div>
  );
}

/**
 * Shared layoutId sliding highlight pill using unified spring (260 / 28 / 0.9).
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
  const reduced = useEffectiveReducedMotion();
  return (
    <motion.span
      layoutId={reduced ? undefined : layoutId}
      transition={reduced ? { duration: 0 } : SPRING_UI}
      className={`pointer-events-none absolute inset-0 ${className}`}
      style={style}
    />
  );
}

/**
 * Unified Modal: scale 0.98 -> 1 + fade (200ms enter, 150ms exit), Escape closes, `data-lenis-prevent`.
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
  const reduced = useEffectiveReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="modal-backdrop"
          data-lenis-prevent
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: reduced ? 0 : DUR_MODAL_EXIT, ease: EASE_OUT } }}
          transition={{ duration: reduced ? 0 : DUR_MODAL_ENTER, ease: EASE_OUT }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 backdrop-blur-[3px]"
          style={{ backgroundColor: 'var(--bg-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          onClick={onClose}
        >
          <motion.div
            key="modal-content"
            data-lenis-prevent
            initial={reduced ? false : { opacity: 0, scale: 0.98, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.98,
              y: 4,
              transition: { duration: reduced ? 0 : DUR_MODAL_EXIT, ease: EASE_OUT },
            }}
            transition={{ duration: reduced ? 0 : DUR_MODAL_ENTER, ease: EASE_OUT }}
            className="w-full rounded-[20px] border p-5 sm:p-6"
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
 * Right-side Drawer: 200ms enter, 150ms exit (transform + opacity only), Escape closes, `data-lenis-prevent`.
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
  const reduced = useEffectiveReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="drawer-backdrop"
          data-lenis-prevent
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: reduced ? 0 : DUR_MODAL_EXIT, ease: EASE_OUT } }}
          transition={{ duration: reduced ? 0 : DUR_MODAL_ENTER, ease: EASE_OUT }}
          className="fixed inset-0 z-50 flex justify-end backdrop-blur-[3px]"
          style={{ backgroundColor: 'var(--bg-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          onClick={onClose}
        >
          <motion.div
            key="drawer-panel"
            data-lenis-prevent
            initial={reduced ? false : { opacity: 0, x: 24, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{
              opacity: 0,
              x: 18,
              scale: 0.98,
              transition: { duration: reduced ? 0 : DUR_MODAL_EXIT, ease: EASE_OUT },
            }}
            transition={{ duration: reduced ? 0 : DUR_MODAL_ENTER, ease: EASE_OUT }}
            className="flex h-full w-full flex-col overflow-y-auto border-l p-6"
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
 * Stagger list/card container: 48ms stagger (40–60ms range), capped at 8 items max,
 * runs ONCE on initial mount so re-renders never replay entrance animations.
 */
export function StaggerContainer({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const reduced = useEffectiveReducedMotion();
  const hasEnteredRef = useRef(false);
  const skipAnimation = reduced || hasEnteredRef.current;

  useEffect(() => {
    hasEnteredRef.current = true;
  }, []);

  let itemIdx = 0;
  const indexedChildren = Children.map(children, (child) => {
    if (!isValidElement(child)) return child;
    const currentIdx = itemIdx++;
    return cloneElement(child as ReactElement<{ _staggerIndex?: number; _skipStagger?: boolean }>, {
      _staggerIndex: Math.min(currentIdx, 7),
      _skipStagger: skipAnimation,
    });
  });

  return <div className={className}>{indexedChildren}</div>;
}

export function StaggerItem({
  className = '',
  style,
  children,
  _staggerIndex = 0,
  _skipStagger = false,
}: {
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  _staggerIndex?: number;
  _skipStagger?: boolean;
}) {
  const reduced = useEffectiveReducedMotion();
  if (reduced || _skipStagger) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  const cappedIndex = Math.min(Math.max(0, _staggerIndex), 7);
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: DUR_ENTER,
        delay: cappedIndex * 0.048,
        ease: EASE_OUT,
      }}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}

/**
 * Reusable action-completion feedback state (morphs icon -> Check cleanly for durationMs).
 */
export function useActionFeedback(durationMs = 1500) {
  const [doneKey, setDoneKey] = useState(0);
  const [done, setDone] = useState(false);
  const timerRef = useRef<number | null>(null);

  const triggerDone = useCallback(() => {
    setDoneKey((k) => k + 1);
    setDone(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setDone(false), durationMs);
  }, [durationMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return { done, doneKey, triggerDone };
}
