import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MenuTriggerButton } from './MenuTriggerButton';
import { useAuthStore } from '../../state/useAuthStore';

interface MenuNavItem {
  readonly path: string;
  readonly label: string;
  readonly tag?: string;
}

const MENU_ITEMS: readonly MenuNavItem[] = [
  { path: '/', label: 'Dashboard' },
  { path: '/tracker', label: 'Match Tracker', tag: 'Coming soon' },
  { path: '/training', label: 'Aim Trainer' },
  { path: '/sensitivity-lab', label: 'Sensitivity Finder' },
  { path: '/diagnostics', label: 'Mouse Diagnostics' },
  { path: '/settings', label: 'Settings' },
];

const OPEN_MS = 700;
const CLOSE_MS = 500;
const REVEAL_EASING = 'cubic-bezier(0.76, 0, 0.24, 1)';
const OVERLAY_ID = 'esports-circle-menu';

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
  return (
    document.body.classList.contains('perf-mode') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function CircleRevealMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [isRendered, setIsRendered] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const { status: authStatus, user: authUser, openLoginModal, signOut } = useAuthStore();
  const ringRef = useRef<HTMLDivElement>(null);
  const circleAnimRef = useRef<Animation | null>(null);
  const ringAnimRef = useRef<Animation | null>(null);
  const animDirRef = useRef<'open' | 'close'>('open');
  const isOpenRef = useRef(false);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    if (isOpen) {
      overlay.removeAttribute('inert');
    } else {
      overlay.setAttribute('inert', '');
    }
  }, [isOpen, isRendered]);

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

    const existing = circleAnimRef.current;
    if (existing && existing.playState === 'running') {
      const rate =
        animDirRef.current === 'open'
          ? open
            ? 1
            : -(OPEN_MS / CLOSE_MS)
          : open
            ? -(CLOSE_MS / OPEN_MS)
            : 1;
      existing.playbackRate = rate;
      if (ringAnimRef.current && ringAnimRef.current.playState === 'running') {
        ringAnimRef.current.playbackRate = rate;
      }
      existing.onfinish = () => {
        overlay.style.clipPath = isOpenRef.current ? `circle(${radius}px at ${cx}px ${cy}px)` : '';
        existing.cancel();
        circleAnimRef.current = null;
        if (!isOpenRef.current) setIsRendered(false);
      };
      return;
    }

    animDirRef.current = open ? 'open' : 'close';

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

    const anim = overlay.animate([{ clipPath: startClip }, { clipPath: endClip }], {
      duration,
      easing: REVEAL_EASING,
      fill: 'forwards',
    });
    circleAnimRef.current = anim;

    anim.onfinish = () => {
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
          { transform: ringStart, opacity: open ? 0.85 : 0 },
          { transform: `scale(${radius * 0.55})`, opacity: 0.9 },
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

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      const target =
        overlayRef.current?.querySelector<HTMLElement>('.menu-link.is-active') ??
        overlayRef.current?.querySelector<HTMLElement>('.menu-link');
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
        className={`menu-ring ${isRendered ? 'is-rendered' : ''}`}
        aria-hidden="true"
      />

      <div
        ref={overlayRef}
        id={OVERLAY_ID}
        className={`menu-overlay ${isRendered ? 'is-rendered' : ''} ${isOpen ? 'is-open' : ''}`}
        role="dialog"
        aria-modal={isOpen ? 'true' : undefined}
        aria-label="Navigation menu"
        aria-hidden={!isOpen}
        data-testid="menu-overlay"
      >
        <div className="menu-overlay-inner">
          <nav aria-label="Primary navigation">
            <p className="menu-eyebrow menu-stagger" style={{ '--menu-idx': 0 } as CSSProperties}>
              Aimetrics
            </p>
            <ul className="menu-list">
              {MENU_ITEMS.map((item, idx) => {
                const isActive = location.pathname === item.path;
                return (
                  <li
                    key={item.path}
                    className="menu-stagger"
                    style={{ '--menu-idx': idx + 1 } as CSSProperties}
                  >
                    <button
                      type="button"
                      className={`menu-link ${isActive ? 'is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      data-testid={`menu-link-${item.path.replace('/', '') || 'dashboard'}`}
                      onClick={() => handleNavigate(item.path)}
                    >
                      <span>{item.label}</span>
                      {item.tag && <span className="menu-link-tag">{item.tag}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div
              className="menu-profile-bar menu-stagger"
              style={{ '--menu-idx': MENU_ITEMS.length + 1 } as CSSProperties}
              data-testid="menu-profile-bar"
            >
              <div className="menu-profile-info">
                <div className="menu-avatar-badge" aria-hidden="true">
                  {authStatus === 'authenticated' && authUser?.avatarUrl ? (
                    <img
                      src={authUser.avatarUrl}
                      alt=""
                      className="menu-avatar-img"
                      referrerPolicy="no-referrer"
                    />
                  ) : authStatus === 'authenticated' && authUser ? (
                    authUser.displayName.charAt(0).toUpperCase()
                  ) : (
                    'G'
                  )}
                </div>
                <div className="min-w-0">
                  <p className="menu-profile-name">
                    {authStatus === 'authenticated' && authUser
                      ? authUser.displayName
                      : 'Guest (Offline)'}
                  </p>
                  <p className="menu-profile-sub">
                    {authStatus === 'authenticated' && authUser
                      ? authUser.email
                      : 'Local stats only'}
                  </p>
                </div>
              </div>
              {authStatus === 'authenticated' ? (
                <button
                  type="button"
                  className="menu-auth-btn"
                  data-testid="menu-logout-btn"
                  onClick={() => {
                    closeMenu();
                    void signOut();
                  }}
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  className="menu-auth-btn"
                  data-testid="menu-signin-btn"
                  onClick={() => {
                    closeMenu();
                    openLoginModal();
                  }}
                >
                  Sign In
                </button>
              )}
            </div>
          </nav>
        </div>
      </div>
    </>
  );
}
