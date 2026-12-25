import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cmPer360, edpi } from '@valo-sens-lab/core';
import { getDataService } from '../../data/appData';
import type { SessionRecord } from '../../data/schemas';
import { useProfileStore } from '../../state/useProfileStore';
import { GlassSpotlightCard } from './GlassSpotlightCard';
import { MenuTriggerButton } from './MenuTriggerButton';

interface MenuNavItem {
  readonly path: string;
  readonly label: string;
  readonly note?: string;
}

const MENU_ITEMS: readonly MenuNavItem[] = [
  { path: '/', label: 'Home' },
  { path: '/training', label: 'Aim Training' },
  { path: '/sensitivity-lab', label: 'Sensitivity Lab' },
  { path: '/analytics', label: 'Analytics' },
  { path: '/coach', label: 'Coach' },
  { path: '/tracker', label: 'Tracker', note: 'Mock' },
  { path: '/diagnostics', label: 'Diagnostics' },
  { path: '/settings', label: 'Settings' },
];

const OPEN_MS = 700;
const CLOSE_MS = 500;
const REVEAL_EASING = 'cubic-bezier(0.76, 0, 0.24, 1)';
const OVERLAY_ID = 'luxury-circle-reveal-menu';

function getTriggerGeometry(button: HTMLElement | null) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rect = button?.getBoundingClientRect();
  const cx = rect ? rect.left + rect.width / 2 : vw - 48;
  const cy = rect ? rect.top + rect.height / 2 : 48;
  const maxX = Math.max(cx, vw - cx);
  const maxY = Math.max(cy, vh - cy);
  const radius = Math.hypot(maxX, maxY) + 12;
  return { cx, cy, radius };
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function CircleRevealMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [recentSessions, setRecentSessions] = useState<readonly SessionRecord[]>([]);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const circleAnimRef = useRef<Animation | null>(null);
  const ringAnimRef = useRef<Animation | null>(null);
  const isOpenRef = useRef(false);

  const navigate = useNavigate();
  const location = useLocation();
  const activeProfile = useProfileStore(s => s.activeProfile);

  // Sync inert attribute cleanly so hidden controls can never be focused or clicked
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    if (isOpen) {
      overlay.removeAttribute('inert');
    } else {
      overlay.setAttribute('inert', '');
    }
  }, [isOpen, isRendered]);

  // Load real recent sessions when menu opens (honest empty state otherwise)
  useEffect(() => {
    if (!isOpen || !activeProfile) return;
    let active = true;
    void getDataService()
      .listRecentSessions(activeProfile.id, 3)
      .then(rows => {
        if (active) setRecentSessions(rows);
      })
      .catch(() => {
        if (active) setRecentSessions([]);
      });
    return () => {
      active = false;
    };
  }, [isOpen, activeProfile]);

  const animateOverlay = useCallback((open: boolean) => {
    const overlay = overlayRef.current;
    const ring = ringRef.current;
    if (!overlay) return;

    if (prefersReducedMotion()) {
      circleAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
      circleAnimRef.current = null;
      ringAnimRef.current = null;
      if (!open) setIsRendered(false);
      return;
    }

    const { cx, cy, radius } = getTriggerGeometry(triggerRef.current);
    if (ring) {
      ring.style.left = `${cx - 1}px`;
      ring.style.top = `${cy - 1}px`;
    }

    // Reverse smoothly mid-flight if an animation is already running
    const existing = circleAnimRef.current;
    if (existing && existing.playState === 'running') {
      existing.playbackRate = open ? 1 : -(OPEN_MS / CLOSE_MS);
      if (ringAnimRef.current && ringAnimRef.current.playState === 'running') {
        ringAnimRef.current.playbackRate = open ? 1 : -(OPEN_MS / CLOSE_MS);
      }
      existing.onfinish = () => {
        overlay.classList.remove('is-animating');
        circleAnimRef.current = null;
        if (!isOpenRef.current) setIsRendered(false);
      };
      return;
    }

    const startClip = open
      ? `circle(0px at ${cx}px ${cy}px)`
      : `circle(${radius}px at ${cx}px ${cy}px)`;
    const endClip = open
      ? `circle(${radius}px at ${cx}px ${cy}px)`
      : `circle(0px at ${cx}px ${cy}px)`;
    const duration = open ? OPEN_MS : CLOSE_MS;

    if (typeof overlay.animate !== 'function') {
      overlay.style.clipPath = endClip;
      if (!open) setIsRendered(false);
      return;
    }

    overlay.classList.add('is-animating');
    const anim = overlay.animate([{ clipPath: startClip }, { clipPath: endClip }], {
      duration,
      easing: REVEAL_EASING,
      fill: 'forwards',
    });
    circleAnimRef.current = anim;

    anim.onfinish = () => {
      overlay.classList.remove('is-animating');
      overlay.style.clipPath = isOpenRef.current ? `circle(${radius}px at ${cx}px ${cy}px)` : '';
      anim.cancel();
      circleAnimRef.current = null;
      if (!isOpenRef.current) setIsRendered(false);
    };

    if (ring && typeof ring.animate === 'function') {
      ringAnimRef.current?.cancel();
      const ringStart = open ? 'scale(1)' : `scale(${radius})`;
      const ringEnd = open ? `scale(${radius})` : 'scale(1)';
      const rAnim = ring.animate(
        [
          { transform: ringStart, opacity: open ? 0.65 : 0 },
          { transform: open ? `scale(${radius * 0.55})` : `scale(${radius * 0.55})`, opacity: 0.7 },
          { transform: ringEnd, opacity: 0 },
        ],
        { duration, easing: REVEAL_EASING, fill: 'none' }
      );
      ringAnimRef.current = rAnim;
      rAnim.onfinish = () => {
        ringAnimRef.current = null;
      };
    }
  }, []);

  const closeMenu = useCallback(() => {
    if (!isOpenRef.current) return;
    isOpenRef.current = false;
    setIsOpen(false);
    animateOverlay(false);
    triggerRef.current?.focus();
  }, [animateOverlay]);

  const toggleMenu = useCallback(() => {
    const next = !isOpenRef.current;
    isOpenRef.current = next;
    if (next) {
      setIsRendered(true);
      setIsOpen(true);
      requestAnimationFrame(() => animateOverlay(true));
    } else {
      setIsOpen(false);
      animateOverlay(false);
      triggerRef.current?.focus();
    }
  }, [animateOverlay]);

  // Keep clip-path covering the full viewport if window is resized while open
  useEffect(() => {
    if (!isOpen || prefersReducedMotion()) return;
    const handleResize = () => {
      const overlay = overlayRef.current;
      if (!overlay || circleAnimRef.current) return;
      const { cx, cy, radius } = getTriggerGeometry(triggerRef.current);
      overlay.style.clipPath = `circle(${radius}px at ${cx}px ${cy}px)`;
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isOpen]);

  // Escape closes + keyboard focus trap keeps Tab inside overlay + trigger
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (event.key !== 'Tab') return;
      const overlay = overlayRef.current;
      const trigger = triggerRef.current;
      if (!overlay || !trigger) return;
      const focusables = [
        ...overlay.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ),
        trigger,
      ];
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeMenu]);

  // Move initial focus to active/first menu item on open
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      const target =
        overlayRef.current?.querySelector<HTMLElement>('.lux-nav-link.is-active') ??
        overlayRef.current?.querySelector<HTMLElement>('.lux-nav-link');
      target?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const handleNavigate = useCallback(
    (path: string) => {
      navigate(path);
      closeMenu();
    },
    [navigate, closeMenu]
  );

  const computedEdpi = activeProfile ? edpi(activeProfile.dpi, activeProfile.sens) : null;
  const computedCm = activeProfile ? cmPer360(activeProfile.dpi, activeProfile.sens) : null;

  return (
    <>
      <MenuTriggerButton
        ref={triggerRef}
        isOpen={isOpen}
        controlsId={OVERLAY_ID}
        onToggle={toggleMenu}
      />

      <div
        ref={ringRef}
        className={`lux-ring ${isRendered ? 'is-rendered' : ''}`}
        aria-hidden="true"
      />

      <div
        ref={overlayRef}
        id={OVERLAY_ID}
        className={`lux-overlay ${isRendered ? 'is-rendered' : ''} ${isOpen ? 'is-open' : ''}`}
        role="dialog"
        aria-modal={isOpen ? 'true' : undefined}
        aria-label="Full-screen navigation"
        aria-hidden={!isOpen}
        data-testid="lux-menu-overlay"
      >
        <div className="lux-orb lux-orb--one" aria-hidden="true" />
        <div className="lux-orb lux-orb--two" aria-hidden="true" />
        <div className="lux-orb lux-orb--three" aria-hidden="true" />

        <div className="lux-overlay-inner">
          <nav aria-label="Primary menu">
            <p
              className="lux-brand-eyebrow lux-stagger"
              style={{ '--lux-idx': 0 } as CSSProperties}
            >
              Valo Sens Lab
            </p>
            <ul className="lux-nav-list">
              {MENU_ITEMS.map((item, idx) => {
                const isActive = location.pathname === item.path;
                return (
                  <li
                    key={item.path}
                    className="lux-stagger"
                    style={{ '--lux-idx': idx + 1 } as CSSProperties}
                  >
                    <button
                      type="button"
                      className={`lux-nav-link ${isActive ? 'is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleNavigate(item.path)}
                    >
                      <span>{item.label}</span>
                      {item.note && <span className="lux-nav-note">{item.note}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="lux-cards-col">
            <GlassSpotlightCard title="Recent activity" index={2} testId="lux-card-activity">
              {recentSessions.length === 0 ? (
                <p className="lux-card-muted" style={{ margin: 0 }}>
                  No recorded sessions yet. Complete a training run to see your latest results here.
                </p>
              ) : (
                <ul className="lux-activity-list">
                  {recentSessions.map(session => (
                    <li key={session.id} className="lux-activity-row">
                      <span className="lux-card-body">{session.mode}</span>
                      <span className="lux-card-muted">
                        {new Date(session.started_at).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </GlassSpotlightCard>

            <GlassSpotlightCard title="Quick actions" index={3} testId="lux-card-actions">
              <div className="lux-quick-actions">
                <button
                  type="button"
                  className="lux-pill-btn"
                  onClick={() => handleNavigate('/training?mode=gridshot')}
                >
                  Start Gridshot
                </button>
                <button
                  type="button"
                  className="lux-pill-btn"
                  onClick={() => handleNavigate('/sensitivity-lab')}
                >
                  Run Sens Lab
                </button>
                <button
                  type="button"
                  className="lux-pill-btn"
                  onClick={() => handleNavigate('/diagnostics')}
                >
                  Calibrate Mouse
                </button>
              </div>
            </GlassSpotlightCard>

            <GlassSpotlightCard title="Account" index={4} testId="lux-card-account">
              {activeProfile ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <p className="lux-card-body">{activeProfile.name}</p>
                  <p className="lux-card-muted" style={{ margin: 0 }}>
                    {activeProfile.dpi} DPI · {activeProfile.sens} sens · eDPI{' '}
                    {computedEdpi?.toFixed(0)} · {computedCm?.toFixed(1)} cm/360
                  </p>
                </div>
              ) : (
                <p className="lux-card-muted" style={{ margin: 0 }}>
                  Local offline profile. Open Settings to configure DPI and sensitivity.
                </p>
              )}
            </GlassSpotlightCard>
          </div>
        </div>
      </div>
    </>
  );
}
