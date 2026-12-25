import { useRef, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'motion/react';
import {
  DUR_BASE,
  EASE_OUT,
  useEffectiveReducedMotion,
} from './components/animate-ui/primitives';

export const MOTION = {
  ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
  easeTuple: EASE_OUT,
  durFastMs: 140,
  durBaseMs: 220,
  durEnterMs: 360,
  durPageMs: 420,
} as const;

export const TRANSITION_CLASSES = {
  colors: 'transition-colors duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
  surface:
    'transition-[background-color,border-color,opacity,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
} as const;

const TAB_ORDER: Record<string, number> = {
  onboarding: -1,
  overview: 0,
  grades: 1,
  progress: 2,
  roadmap: 3,
  timetable: 4,
  reminders: 5,
  data: 6,
};

/**
 * Direction-aware instant Tab Transition Stage (Direction A — Linear / Raycast feel):
 * - Zero exit wait lag: responds on the very first frame of click.
 * - Slides +12px -> 0 when moving down the sidebar, or -12px -> 0 when moving up.
 * - Never sets persistent `will-change: transform` so `position: fixed` descendants stay viewport-accurate.
 */
export function ViewStage({
  stageKey,
  children,
}: {
  stageKey: string;
  children: ReactNode;
}) {
  const reduced = useEffectiveReducedMotion();
  const prevKeyRef = useRef<string>(stageKey);

  let dir = 1;
  if (prevKeyRef.current !== stageKey) {
    const prevIdx = TAB_ORDER[prevKeyRef.current] ?? 0;
    const nextIdx = TAB_ORDER[stageKey] ?? 0;
    dir = nextIdx >= prevIdx ? 1 : -1;
    prevKeyRef.current = stageKey;
  }

  if (reduced) {
    return (
      <div key={stageKey} data-motion-stage={stageKey} className="w-full">
        {children}
      </div>
    );
  }

  return (
    <motion.div
      key={stageKey}
      data-motion-stage={stageKey}
      initial={{ opacity: 0, y: dir * 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: DUR_BASE, ease: EASE_OUT }}
      className="w-full"
    >
      {children}
    </motion.div>
  );
}

export function MotionSurface({
  slot,
  className = '',
  style,
  children,
}: {
  slot: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div data-motion-slot={slot} className={`${TRANSITION_CLASSES.surface} ${className}`} style={style}>
      {children}
    </div>
  );
}
