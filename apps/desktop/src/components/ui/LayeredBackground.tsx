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

const EMBER_COUNT = 26;

function createEmbers(width: number, height: number): Ember[] {
  const list: Ember[] = [];
  for (let i = 0; i < EMBER_COUNT; i++) {
    list.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 1.6,
      vy: 10 + Math.random() * 18,
      vx: (Math.random() - 0.5) * 6,
      alpha: 0.14 + Math.random() * 0.24,
      color: i % 3 === 0 ? '#D9693F' : '#C8363F',
    });
  }
  return list;
}

export function LayeredBackground({ className = '' }: LayeredBackgroundProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const slashRef = useRef<HTMLDivElement>(null);
  const reticleLayerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let embers = createEmbers(width, height);

    let pointerX = 0;
    let pointerY = 0;
    let currentX = 0;
    let currentY = 0;
    let scrollY = window.scrollY;
    let rafId = 0;
    let lastTime = performance.now();
    let hidden = document.hidden;
    let arenaActive = document.body.classList.contains('arena-active');

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      embers = createEmbers(width, height);
    };

    const drawEmbers = (dtSec: number, move: boolean) => {
      ctx.clearRect(0, 0, width, height);
      for (const e of embers) {
        if (move) {
          e.y -= e.vy * dtSec;
          e.x += e.vx * dtSec;
          if (e.y < -8) {
            e.y = height + 8;
            e.x = Math.random() * width;
          }
          if (e.x < -8) e.x = width + 8;
          if (e.x > width + 8) e.x = -8;
        }
        ctx.globalAlpha = e.alpha;
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      rafId = 0;
      if (hidden || arenaActive || reducedMotion) return;

      const dtSec = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Gentle smoothed mouse + scroll parallax (transform-only)
      currentX += (pointerX - currentX) * 0.06;
      currentY += (pointerY - currentY) * 0.06;

      if (reticleLayerRef.current) {
        const sy = Math.min(scrollY * 0.05, 80);
        reticleLayerRef.current.style.transform = `translate3d(${(currentX * 14).toFixed(2)}px, ${(currentY * 14 - sy).toFixed(2)}px, 0)`;
      }
      if (slashRef.current) {
        const sy = Math.min(scrollY * 0.08, 120);
        slashRef.current.style.transform = `translate3d(${(-currentX * 10).toFixed(2)}px, ${(currentY * 6 - sy).toFixed(2)}px, 0)`;
      }

      drawEmbers(dtSec, true);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || hidden || arenaActive || reducedMotion) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const syncPauseState = () => {
      hidden = document.hidden;
      arenaActive = document.body.classList.contains('arena-active');
      const paused = hidden || arenaActive || reducedMotion;
      root.classList.toggle('is-paused', paused);
      if (paused) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const onPointerMove = (e: MouseEvent) => {
      if (width <= 0 || height <= 0) return;
      pointerX = (e.clientX / width - 0.5) * 2;
      pointerY = (e.clientY / height - 0.5) * 2;
    };

    const onScroll = () => {
      scrollY = window.scrollY;
    };

    const observer = new MutationObserver(syncPauseState);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    resize();
    drawEmbers(0, false);

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', syncPauseState);

    syncPauseState();

    return () => {
      stopLoop();
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', syncPauseState);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={`layered-bg ${className}`.trim()}
      aria-hidden="true"
      data-testid="layered-background"
    >
      {/* 1. Soft drifting crimson & steel glows */}
      <div className="lb-glow lb-glow--crimson" />
      <div className="lb-glow lb-glow--steel" />

      {/* 2. Perspective horizon floor grid (~8% opacity) */}
      <div className="lb-grid-wrap">
        <div className="lb-grid" />
      </div>

      {/* 3. Large faint rotating reticle rings (mostly off-center / off-screen) */}
      <div ref={reticleLayerRef} className="lb-reticle-layer">
        <svg className="lb-reticle lb-reticle--tr" viewBox="0 0 400 400" fill="none">
          <circle cx="200" cy="200" r="150" stroke="#7D89A6" strokeWidth="1" />
          <circle
            cx="200"
            cy="200"
            r="108"
            stroke="#7D89A6"
            strokeWidth="0.75"
            strokeDasharray="6 10"
          />
          <line x1="200" y1="18" x2="200" y2="54" stroke="#7D89A6" strokeWidth="1" />
          <line x1="200" y1="346" x2="200" y2="382" stroke="#7D89A6" strokeWidth="1" />
          <line x1="18" y1="200" x2="54" y2="200" stroke="#7D89A6" strokeWidth="1" />
          <line x1="346" y1="200" x2="382" y2="200" stroke="#7D89A6" strokeWidth="1" />
        </svg>

        <svg className="lb-reticle lb-reticle--bl" viewBox="0 0 360 360" fill="none">
          <circle cx="180" cy="180" r="136" stroke="#C8363F" strokeWidth="1" />
          <circle cx="180" cy="180" r="88" stroke="#7D89A6" strokeWidth="0.75" />
          <line x1="180" y1="12" x2="180" y2="42" stroke="#C8363F" strokeWidth="1" />
          <line x1="180" y1="318" x2="180" y2="348" stroke="#C8363F" strokeWidth="1" />
          <line x1="12" y1="180" x2="42" y2="180" stroke="#C8363F" strokeWidth="1" />
          <line x1="318" y1="180" x2="348" y2="180" stroke="#C8363F" strokeWidth="1" />
        </svg>
      </div>

      {/* 4. Thin diagonal crimson slashes shifting subtly on scroll */}
      <div ref={slashRef} className="lb-slashes">
        <span className="lb-slash lb-slash--one" />
        <span className="lb-slash lb-slash--two" />
        <span className="lb-slash lb-slash--three" />
      </div>

      {/* 5. Single-canvas floating ember particles */}
      <canvas ref={canvasRef} className="lb-canvas" />

      {/* 6. Subtle static grain texture preventing color banding */}
      <div className="lb-grain" />
    </div>
  );
}
