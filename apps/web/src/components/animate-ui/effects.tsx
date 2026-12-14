import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_OUT } from './primitives';

/**
 * Linear/Vercel-style Cursor Border Spotlight wrapper.
 * Casts a subtle radial highlight along the card border & surface following the pointer.
 */
export function SpotlightCard({
  className = '',
  style,
  children,
}: {
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top, visible: true });
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={() => setSpot((s) => ({ ...s, visible: false }))}
      className={`relative overflow-hidden ${className}`}
      style={style}
    >
      {/* Subtle surface spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: spot.visible ? 1 : 0,
          background: `radial-gradient(240px circle at ${spot.x}px ${spot.y}px, var(--accent-soft), transparent 72%)`,
        }}
      />
      {/* Crisp border spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: spot.visible ? 1 : 0,
          padding: 1,
          background: `radial-gradient(190px circle at ${spot.x}px ${spot.y}px, var(--accent), transparent 70%)`,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * One-shot Animated Border Beam + optional soft celebration wash.
 * Increment `triggerKey` (> 0) to sweep a clean luminous beam 1 full lap around the container border.
 */
export function BorderBeam({
  triggerKey,
  color = 'var(--positive)',
  softWash = false,
  radius = 12,
}: {
  triggerKey: number;
  color?: string;
  softWash?: boolean;
  radius?: number;
}) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (triggerKey <= 0) return;
    setActive(true);
    const id = window.setTimeout(() => setActive(false), 1150);
    return () => window.clearTimeout(id);
  }, [triggerKey]);

  return (
    <AnimatePresence>
      {active ? (
        <motion.div
          key={triggerKey}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
          style={{ borderRadius: radius }}
        >
          {softWash ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.16, 0] }}
              transition={{ duration: 1.0, ease: EASE_OUT }}
              className="absolute inset-0"
              style={{ backgroundColor: color }}
            />
          ) : null}
          <svg
            className="h-full w-full"
            preserveAspectRatio="none"
            viewBox="0 0 100 100"
            fill="none"
          >
            <motion.rect
              x="0.75"
              y="0.75"
              width="98.5"
              height="98.5"
              rx={Math.min(14, radius * 0.4)}
              stroke={color}
              strokeWidth="2.2"
              vectorEffect="non-scaling-stroke"
              initial={{ pathLength: 0.22, pathOffset: 0, opacity: 0.95 }}
              animate={{ pathLength: 0.26, pathOffset: 1, opacity: [0.95, 1, 0] }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Lightweight internal click ripple for tabs & nav items (strictly clipped inside overflow-hidden).
 */
export function useInnerRipple() {
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const idRef = useRef(0);

  const triggerRipple = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const id = ++idRef.current;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setRipples((prev) => [...prev.slice(-2), { id, x, y }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 520);
  }, []);

  const RippleLayer = (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {ripples.map((r) => (
        <motion.span
          key={r.id}
          initial={{ scale: 0, opacity: 0.32 }}
          animate={{ scale: 2.8, opacity: 0 }}
          transition={{ duration: 0.48, ease: EASE_OUT }}
          className="absolute h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: r.x,
            top: r.y,
            backgroundColor: 'var(--accent)',
          }}
        />
      ))}
    </span>
  );

  return { triggerRipple, RippleLayer };
}

/**
 * Reusable action-completion feedback state (morphs icon -> Check + fires BorderBeam for 1.6s).
 */
export function useActionFeedback(durationMs = 1600) {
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
