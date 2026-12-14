import { useEffect, useRef } from 'react';

export type ParticlePreset = 'success' | 'milestone' | 'settle' | 'theme';

export interface ParticleEmitOptions {
  x: number;
  y: number;
  preset?: ParticlePreset;
}

export interface PerimeterEmitOptions {
  rect: DOMRect;
  preset?: 'milestone' | 'success';
}

type ParticleShape = 'diamond' | 'plus' | 'dot' | 'ring';

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  maxRadius: number;
  rotation: number;
  vRot: number;
  drag: number;
  gravity: number;
  age: number;
  life: number;
  color: string;
  alpha: number;
  shape: ParticleShape;
}

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  depth: number; // 0.35 (far) .. 1.0 (near) for parallax
  size: number;
  shape: 'dot' | 'diamond';
  baseAlpha: number;
  phase: number;
  useAccent: boolean;
}

type PointListener = (opts: ParticleEmitOptions) => void;
type PerimeterListener = (opts: PerimeterEmitOptions) => void;

const pointListeners = new Set<PointListener>();
const perimeterListeners = new Set<PerimeterListener>();

/**
 * Emit geometric particles at viewport coordinates (x, y).
 */
export function emitParticles(opts: ParticleEmitOptions): void {
  for (const fn of pointListeners) fn(opts);
}

/**
 * Emit particles anchored to a DOM element (center by default, or custom anchor [0..1]).
 */
export function emitParticlesFromElement(
  el: HTMLElement | null | undefined,
  preset: ParticlePreset = 'success',
  anchorX = 0.5,
  anchorY = 0.5
): void {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  emitParticles({
    x: rect.left + rect.width * anchorX,
    y: rect.top + rect.height * anchorY,
    preset,
  });
}

/**
 * Emit particles evenly distributed along all 4 perimeter edges of an element
 * (guaranteed centered on the card/button, never off-center).
 */
export function emitParticlesAroundElement(
  el: HTMLElement | null | undefined,
  preset: 'milestone' | 'success' = 'milestone'
): void {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  for (const fn of perimeterListeners) fn({ rect, preset });
}

function readPalette(): { accent: string; positive: string; muted: string } {
  if (typeof window === 'undefined') {
    return { accent: '#1d5fc2', positive: '#16a34a', muted: '#6e6e68' };
  }
  const cs = getComputedStyle(document.documentElement);
  return {
    accent: cs.getPropertyValue('--accent').trim() || '#1d5fc2',
    positive: cs.getPropertyValue('--positive').trim() || '#16a34a',
    muted: cs.getPropertyValue('--text-muted').trim() || '#6e6e68',
  };
}

function pickShape(idx: number): ParticleShape {
  const mod = idx % 3;
  if (mod === 0) return 'diamond';
  if (mod === 1) return 'plus';
  return 'dot';
}

function spawnPointPreset(opts: ParticleEmitOptions): BurstParticle[] {
  const preset = opts.preset ?? 'success';
  const { accent, positive } = readPalette();
  const out: BurstParticle[] = [];

  if (preset === 'theme') {
    // Single crisp hairline shockwave ring synchronized with Circular Reveal
    out.push({
      x: opts.x,
      y: opts.y,
      vx: 0,
      vy: 0,
      size: 10,
      maxRadius: 54,
      rotation: 0,
      vRot: 0,
      drag: 1,
      gravity: 0,
      age: 0,
      life: 520,
      color: accent,
      alpha: 0.48,
      shape: 'ring',
    });
    return out;
  }

  if (preset === 'settle') {
    // Gentle ambient shimmer around the resting tip of a progress bar (zero spray jet)
    out.push({
      x: opts.x,
      y: opts.y,
      vx: 0,
      vy: 0,
      size: 4,
      maxRadius: 18,
      rotation: 0,
      vRot: 0,
      drag: 1,
      gravity: 0,
      age: 0,
      life: 440,
      color: accent,
      alpha: 0.36,
      shape: 'ring',
    });
    const count = 6;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 0.65 + Math.random() * 0.95;
      out.push({
        x: opts.x + (Math.random() - 0.5) * 4,
        y: opts.y + (Math.random() - 0.5) * 4,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 0.35,
        size: 2.2 + Math.random() * 1.4,
        maxRadius: 0,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.06,
        drag: 0.94,
        gravity: -0.008, // gentle float upward
        age: 0,
        life: 560 + Math.random() * 180,
        color: i % 3 === 0 ? positive : accent,
        alpha: 0.72,
        shape: i % 2 === 0 ? 'diamond' : 'dot',
      });
    }
    return out;
  }

  // 'success' / 'milestone' point burst: crisp diamonds, + crosses, dots + hairline ring
  const count = preset === 'milestone' ? 16 : 12;
  out.push({
    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    size: 8,
    maxRadius: 42,
    rotation: 0,
    vRot: 0,
    drag: 1,
    gravity: 0,
    age: 0,
    life: 480,
    color: preset === 'milestone' ? positive : accent,
    alpha: 0.36,
    shape: 'ring',
  });
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
    const speed = 1.9 + Math.random() * 2.1;
    out.push({
      x: opts.x,
      y: opts.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 0.3,
      size: 2.6 + Math.random() * 1.8,
      maxRadius: 0,
      rotation: Math.random() * Math.PI,
      vRot: (Math.random() - 0.5) * 0.09,
      drag: 0.94,
      gravity: 0.03,
      age: 0,
      life: 640 + Math.random() * 220,
      color: i % 2 === 0 ? positive : accent,
      alpha: 0.85,
      shape: pickShape(i),
    });
  }
  return out;
}

function spawnPerimeterPreset(opts: PerimeterEmitOptions): BurstParticle[] {
  const { rect, preset = 'milestone' } = opts;
  const { accent, positive } = readPalette();
  const out: BurstParticle[] = [];
  const count = preset === 'milestone' ? 20 : 12;
  const perimeter = 2 * (rect.width + rect.height);

  for (let i = 0; i < count; i++) {
    const dist = (perimeter * (i + Math.random() * 0.45)) / count;
    let x = rect.left;
    let y = rect.top;
    let nx = 0;
    let ny = -1;

    if (dist < rect.width) {
      // Top edge
      x = rect.left + dist;
      y = rect.top;
      nx = (Math.random() - 0.5) * 0.45;
      ny = -1;
    } else if (dist < rect.width + rect.height) {
      // Right edge
      x = rect.right;
      y = rect.top + (dist - rect.width);
      nx = 1;
      ny = (Math.random() - 0.5) * 0.45;
    } else if (dist < 2 * rect.width + rect.height) {
      // Bottom edge
      x = rect.right - (dist - rect.width - rect.height);
      y = rect.bottom;
      nx = (Math.random() - 0.5) * 0.45;
      ny = 1;
    } else {
      // Left edge
      x = rect.left;
      y = rect.bottom - (dist - 2 * rect.width - rect.height);
      nx = -1;
      ny = (Math.random() - 0.5) * 0.45;
    }

    const len = Math.hypot(nx, ny) || 1;
    const speed = (preset === 'milestone' ? 1.55 : 1.35) + Math.random() * 1.65;

    out.push({
      x,
      y,
      vx: (nx / len) * speed,
      vy: (ny / len) * speed - 0.2,
      size: 2.8 + Math.random() * 1.8,
      maxRadius: 0,
      rotation: Math.random() * Math.PI,
      vRot: (Math.random() - 0.5) * 0.08,
      drag: 0.945,
      gravity: 0.02,
      age: 0,
      life: 700 + Math.random() * 240,
      color: i % 2 === 0 ? positive : accent,
      alpha: 0.86,
      shape: pickShape(i),
    });
  }

  return out;
}

function drawDiamond(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.25);
  ctx.quadraticCurveTo(r * 0.22, -r * 0.22, r * 1.1, 0);
  ctx.quadraticCurveTo(r * 0.22, r * 0.22, 0, r * 1.25);
  ctx.quadraticCurveTo(-r * 0.22, r * 0.22, -r * 1.1, 0);
  ctx.quadraticCurveTo(-r * 0.22, -r * 0.22, 0, -r * 1.25);
  ctx.closePath();
  ctx.fill();
}

function drawPlus(ctx: CanvasRenderingContext2D, r: number) {
  ctx.lineWidth = Math.max(1.15, r * 0.34);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.stroke();
}

/**
 * Fullscreen Canvas 2D overlay combining:
 * 1) Parallax-depth Ambient Flow-Field dust (24 refined geometric motes)
 * 2) Precision geometric micro-bursts (4-point diamonds, crisp '+' crosses, dots, hairline rings)
 */
export function ParticleOverlay({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (reducedMotion) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Seed 24 ambient particles with depth parallax (far: subtle tiny dot, near: soft diamond/dot)
    const ambient: AmbientParticle[] = Array.from({ length: 24 }, (_, i) => {
      const depth = 0.35 + Math.random() * 0.65;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: 0,
        vy: 0,
        depth,
        size: 1.0 + depth * 1.45,
        shape: i % 4 === 0 ? 'diamond' : 'dot',
        baseAlpha: 0.06 + depth * 0.09,
        phase: Math.random() * Math.PI * 2,
        useAccent: i % 3 === 0,
      };
    });

    const bursts: BurstParticle[] = [];
    const mouse = { x: width * 0.5, y: height * 0.5, active: false };
    const parallax = { x: 0, y: 0 };
    let palette = readPalette();
    let paletteTick = 0;

    const onPointEmit: PointListener = (opts) => {
      palette = readPalette();
      bursts.push(...spawnPointPreset(opts));
      if (bursts.length > 150) bursts.splice(0, bursts.length - 150);
    };

    const onPerimeterEmit: PerimeterListener = (opts) => {
      palette = readPalette();
      bursts.push(...spawnPerimeterPreset(opts));
      if (bursts.length > 150) bursts.splice(0, bursts.length - 150);
    };

    pointListeners.add(onPointEmit);
    perimeterListeners.add(onPerimeterEmit);

    const onPointerMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };
    const onPointerLeave = () => {
      mouse.active = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      rafId = window.requestAnimationFrame(loop);
      if (document.visibilityState === 'hidden') {
        lastTime = now;
        return;
      }

      const dt = Math.min(34, Math.max(8, now - lastTime));
      const dtNorm = dt / 16.67;
      lastTime = now;

      paletteTick += dt;
      if (paletteTick > 600) {
        palette = readPalette();
        paletteTick = 0;
      }

      // Smooth cursor parallax target
      const targetPx = mouse.active ? ((mouse.x / Math.max(1, width)) - 0.5) * -18 : 0;
      const targetPy = mouse.active ? ((mouse.y / Math.max(1, height)) - 0.5) * -14 : 0;
      parallax.x += (targetPx - parallax.x) * 0.045 * dtNorm;
      parallax.y += (targetPy - parallax.y) * 0.045 * dtNorm;

      ctx.clearRect(0, 0, width, height);

      // 1. Ambient parallax flow-field motes
      for (const p of ambient) {
        const flowAngle =
          Math.sin(p.x * 0.002 + now * 0.00018 + p.phase) * Math.PI +
          Math.cos(p.y * 0.002 - now * 0.00015) * 1.05;

        const speedScale = 0.14 + p.depth * 0.16;
        p.vx += (Math.cos(flowAngle) * speedScale - p.vx) * 0.04 * dtNorm;
        p.vy += (Math.sin(flowAngle) * speedScale - p.vy) * 0.04 * dtNorm;

        p.x += p.vx * dtNorm;
        p.y += p.vy * dtNorm;

        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;
        if (p.y < -16) p.y = height + 16;
        if (p.y > height + 16) p.y = -16;

        const rx = p.x + parallax.x * p.depth;
        const ry = p.y + parallax.y * p.depth;
        const twinkle = 0.72 + 0.28 * Math.sin(now * 0.0011 + p.phase);

        ctx.save();
        ctx.globalAlpha = p.baseAlpha * twinkle;
        ctx.fillStyle = p.useAccent ? palette.accent : palette.muted;

        if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(rx, ry, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.translate(rx, ry);
          ctx.rotate(p.phase + now * 0.00025);
          drawDiamond(ctx, p.size * 1.35);
        }
        ctx.restore();
      }

      // 2. Interactive geometric micro-bursts
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i]!;
        b.age += dt;
        if (b.age >= b.life) {
          bursts.splice(i, 1);
          continue;
        }

        const t = b.age / b.life;
        const fade = 1 - t * t * (3 - 2 * t);

        if (b.shape === 'ring') {
          const easedR = b.size + (b.maxRadius - b.size) * (1 - Math.pow(1 - t, 3));
          ctx.save();
          ctx.globalAlpha = b.alpha * fade;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = Math.max(0.7, 1.5 * (1 - t));
          ctx.beginPath();
          ctx.arc(b.x, b.y, easedR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          continue;
        }

        const dragPow = Math.pow(b.drag, dtNorm);
        b.vx *= dragPow;
        b.vy = b.vy * dragPow + b.gravity * dtNorm;
        b.x += b.vx * dtNorm;
        b.y += b.vy * dtNorm;
        b.rotation += b.vRot * dtNorm;

        // Crisp pop-in (first 12% of life) then smooth fade-out
        const scaleIn = t < 0.12 ? 0.5 + (t / 0.12) * 0.5 : 1;
        const r = b.size * scaleIn * (0.55 + 0.45 * fade);

        ctx.save();
        ctx.globalAlpha = b.alpha * fade;
        ctx.fillStyle = b.color;
        ctx.strokeStyle = b.color;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rotation);

        if (b.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.shape === 'diamond') {
          drawDiamond(ctx, r * 1.15);
        } else {
          drawPlus(ctx, r * 1.05);
        }
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      pointListeners.delete(onPointEmit);
      perimeterListeners.delete(onPerimeterEmit);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60]"
    />
  );
}
