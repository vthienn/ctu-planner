import type { CSSProperties, ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_OUT } from './components/animate-ui/primitives';

export const MOTION = {
  ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
  easeTuple: EASE_OUT,
  durFastMs: 150,
  durPopoverMs: 190,
  durPanelMs: 260,
  durEnterMs: 300,
} as const;

export const TRANSITION_CLASSES = {
  colors: 'transition-colors duration-150',
  layoutWidth: 'transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
  surface: 'transition-[background-color,border-color,opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]',
} as const;

export function ViewStage({
  stageKey,
  children,
}: {
  stageKey: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={stageKey}
        data-motion-stage={stageKey}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.2, ease: EASE_OUT }}
        className="w-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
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
