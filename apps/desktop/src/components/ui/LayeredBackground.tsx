import { useEffect, useRef } from 'react';

export interface LayeredBackgroundProps {
  readonly className?: string;
}

interface Ember {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  color: string;
}

const MAX_CANVAS_WIDTH = 960;
const MAX_CANVAS_HEIGHT = 540;
const EMBER_COUNT = 16;
const TARGET_FRAME_MS = 1000 / 30;

function createEmbers(width: number, height: number): Ember[] {
  const list: Ember[] = [];
  for (let i = 0; i < EMBER_COUNT; i++) {
    list.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.8 + Math.random() * 1.2,
      vy: 8 + Math.random() * 14,
      vx: (Math.random() - 0.5) * 4,
      alpha: 0.14 + Math.random() * 0.22,
      color: i % 3 === 0 ? '#D9693F' : '#C8363F',
    });
  }
  return list;
}

/**
 * Single capped-resolution canvas background (max 960x540, dpr 1, <=30 FPS).
 * Replaces multiple blurred/animated DOM layers, rotating SVGs, and SVG noise filters
 * to keep WebView2 GPU process RAM and idle CPU low.
 * Draws once statically when Performance Mode, reduced motion, arena mode, or hidden.
 */
export function LayeredBackground({ className = '' }: LayeredBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cw = 960;
    let ch = 540;
    let embers = createEmbers(cw, ch);
    let rafId = 0;
    let lastDrawMs = 0;
    let phase = 0;
    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;

    const isStaticMode = () =>
      document.hidden ||
      document.body.classList.contains('arena-active') ||
      document.body.classList.contains('perf-mode') ||
      document.body.classList.contains('window-hidden') ||
      reducedMotion;

    const renderFrame = (dtSec: number, animate: boolean) => {
      if (animate) {
        phase += dtSec * 0.22;
        smoothX += (pointerX - smoothX) * 0.08;
        smoothY += (pointerY - smoothY) * 0.08;
      }

      // 1. Solid dark base
      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 0, cw, ch);

      const perfMode = document.body.classList.contains('perf-mode');

      // 2. Soft crimson & steel corner glows (gentle drift when animated)
      const driftX = animate ? Math.sin(phase) * cw * 0.03 : 0;
      const driftY = animate ? Math.cos(phase * 0.8) * ch * 0.03 : 0;

      const crimsonGlow = ctx.createRadialGradient(
        cw * 0.06 + driftX,
        ch * 0.06 + driftY,
        0,
        cw * 0.06 + driftX,
        ch * 0.06 + driftY,
        cw * 0.56
      );
      crimsonGlow.addColorStop(0, 'rgba(58, 16, 21, 0.72)');
      crimsonGlow.addColorStop(0.45, 'rgba(58, 16, 21, 0.22)');
      crimsonGlow.addColorStop(1, 'rgba(9, 9, 11, 0)');
      ctx.fillStyle = crimsonGlow;
      ctx.fillRect(0, 0, cw, ch);

      const steelGlow = ctx.createRadialGradient(
        cw * 0.94 - driftX,
        ch * 0.94 - driftY,
        0,
        cw * 0.94 - driftX,
        ch * 0.94 - driftY,
        cw * 0.58
      );
      steelGlow.addColorStop(0, 'rgba(20, 26, 42, 0.78)');
      steelGlow.addColorStop(0.45, 'rgba(20, 26, 42, 0.24)');
      steelGlow.addColorStop(1, 'rgba(9, 9, 11, 0)');
      ctx.fillStyle = steelGlow;
      ctx.fillRect(0, 0, cw, ch);

      // 3. Subtle perspective horizon grid (~7% opacity)
      const horizonY = ch * 0.56;
      ctx.strokeStyle = 'rgba(236, 234, 230, 0.065)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i <= 7; i++) {
        const t = i / 7;
        const y = horizonY + t * t * (ch - horizonY);
        ctx.moveTo(0, y);
        ctx.lineTo(cw, y);
      }
      const centerX = cw * 0.5 + (animate ? smoothX * 10 : 0);
      for (let i = -8; i <= 8; i++) {
        ctx.moveTo(centerX + i * cw * 0.032, horizonY);
        ctx.lineTo(centerX + i * cw * 0.145, ch);
      }
      ctx.stroke();

      // 4. Faint off-center reticle rings
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 137, 166, 0.11)';
      ctx.lineWidth = 1;
      const trX = cw * 0.96 + (animate ? smoothX * 8 : 0);
      const trY = ch * 0.05 + (animate ? smoothY * 8 : 0);
      ctx.beginPath();
      ctx.arc(trX, trY, Math.min(cw, ch) * 0.28, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(200, 54, 63, 0.09)';
      const blX = cw * 0.04 + (animate ? smoothX * 6 : 0);
      const blY = ch * 0.96 + (animate ? smoothY * 6 : 0);
      ctx.beginPath();
      ctx.arc(blX, blY, Math.min(cw, ch) * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 5. Diagonal crimson slashes
      const slashShift = animate ? -smoothX * 6 : 0;
      ctx.strokeStyle = 'rgba(200, 54, 63, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-cw * 0.05 + slashShift, ch * 0.36);
      ctx.lineTo(cw * 0.48 + slashShift, ch * 0.14);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(200, 54, 63, 0.15)';
      ctx.beginPath();
      ctx.moveTo(cw * 0.56 + slashShift, ch * 0.8);
      ctx.lineTo(cw * 1.05 + slashShift, ch * 0.6);
      ctx.stroke();

      // 6. Embers (skipped entirely in Performance Mode)
      if (!perfMode) {
        for (const e of embers) {
          if (animate) {
            e.y -= e.vy * dtSec;
            e.x += e.vx * dtSec;
            if (e.y < -6) {
              e.y = ch + 6;
              e.x = Math.random() * cw;
            }
            if (e.x < -6) e.x = cw + 6;
            if (e.x > cw + 6) e.x = -6;
          }
          ctx.globalAlpha = e.alpha;
          ctx.fillStyle = e.color;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    };

    const resize = () => {
      const vw = Math.max(window.innerWidth, 1);
      const vh = Math.max(window.innerHeight, 1);
      const scale = Math.min(1, MAX_CANVAS_WIDTH / vw, MAX_CANVAS_HEIGHT / vh);
      cw = Math.max(320, Math.round(vw * scale));
      ch = Math.max(180, Math.round(vh * scale));
      canvas.width = cw;
      canvas.height = ch;
      embers = createEmbers(cw, ch);
      renderFrame(0, false);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (isStaticMode()) return;
      if (now - lastDrawMs >= TARGET_FRAME_MS) {
        const dtSec = lastDrawMs === 0 ? 0.033 : Math.min((now - lastDrawMs) / 1000, 0.08);
        lastDrawMs = now;
        renderFrame(dtSec, true);
      }
      rafId = requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (isStaticMode()) {
        stopLoop();
        renderFrame(0, false);
      } else if (!rafId) {
        lastDrawMs = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: MouseEvent) => {
      if (isStaticMode()) return;
      pointerX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      pointerY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    };

    const observer = new MutationObserver(syncLoop);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', syncLoop);
    syncLoop();

    return () => {
      stopLoop();
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onPointerMove);
      document.removeEventListener('visibilitychange', syncLoop);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`layered-bg lb-canvas-single ${className}`.trim()}
      aria-hidden="true"
      data-testid="layered-background"
    />
  );
}
