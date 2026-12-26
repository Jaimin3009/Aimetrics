import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import type { OAuthProvider } from '../../services/authService';
import { useAuthStore } from '../../state/useAuthStore';

type AuthMode = 'signin' | 'signup' | 'forgot';

interface TargetDot {
  readonly id: number;
  readonly xPct: number;
  readonly yPct: number;
  readonly size: number;
  readonly delay: number;
  readonly duration: number;
}

const TARGET_DOTS: readonly TargetDot[] = [
  { id: 1, xPct: 12, yPct: 22, size: 18, delay: 0, duration: 7.5 },
  { id: 2, xPct: 86, yPct: 20, size: 14, delay: 1.2, duration: 8.5 },
  { id: 3, xPct: 18, yPct: 76, size: 22, delay: 2.1, duration: 9.0 },
  { id: 4, xPct: 82, yPct: 72, size: 16, delay: 0.7, duration: 7.8 },
  { id: 5, xPct: 50, yPct: 12, size: 12, delay: 1.8, duration: 8.2 },
  { id: 6, xPct: 74, yPct: 88, size: 15, delay: 3.0, duration: 9.4 },
];

function isReducedOrPerf(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    document.body.classList.contains('perf-mode') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function ReticleSpinner() {
  return (
    <svg className="auth-spinner" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="12" y1="2" x2="12" y2="6" stroke="currentColor" strokeWidth="2" />
      <line x1="12" y1="18" x2="12" y2="22" stroke="currentColor" strokeWidth="2" />
      <line x1="2" y1="12" x2="6" y2="12" stroke="currentColor" strokeWidth="2" />
      <line x1="18" y1="12" x2="22" y2="12" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg className="auth-provider-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.25-.95 2.3-2 3l3.24 2.52C20.64 17.87 21.75 15.2 21.75 12c0-.66-.06-1.3-.17-1.8H12z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.61-2.43l-3.24-2.52c-.9.6-2.04.96-3.37.96-2.6 0-4.8-1.75-5.59-4.1H3.07v2.58A10 10 0 0 0 12 22z"
      />
      <path
        fill="#FBBC05"
        d="M6.41 13.91A5.97 5.97 0 0 1 6.1 12c0-.66.11-1.31.31-1.91V7.51H3.07A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.49l3.34-2.58z"
      />
      <path
        fill="#4285F4"
        d="M12 5.98c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 2.98 14.7 2 12 2a10 10 0 0 0-8.93 5.51l3.34 2.58c.79-2.35 2.99-4.11 5.59-4.11z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg className="auth-provider-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-1.05-.01-1.9-2.78.62-3.37-1.21-3.37-1.21-.46-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.9 1.56 2.35 1.11 2.92.85.09-.66.35-1.11.63-1.36-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.35 9.35 0 0 1 12 6.84c.85 0 1.7.12 2.5.34 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.81 0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2z" />
    </svg>
  );
}

function DiscordIcon() {
  return (
    <svg className="auth-provider-icon" viewBox="0 0 24 24" fill="#5865F2" aria-hidden="true">
      <path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.44.86-.61 1.25a18.27 18.27 0 0 0-5.49 0 12.64 12.64 0 0 0-.62-1.25.08.08 0 0 0-.08-.04A19.74 19.74 0 0 0 3.67 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.05 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1-.01-.12c.13-.1.25-.2.37-.3a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01c.12.1.24.2.37.3a.08.08 0 0 1-.01.13 12.3 12.3 0 0 1-1.87.9.08.08 0 0 0-.04.1c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.05c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42zm7.98 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42z" />
    </svg>
  );
}

export function LoginScreen() {
  const {
    status,
    configured,
    loginModalOpen,
    busy,
    oauthProvider,
    error,
    notice,
    shakeKey,
    exiting,
    signIn,
    signUp,
    signInWithProvider,
    cancelOAuth,
    forgotPassword,
    continueAsGuest,
    closeLoginModal,
    clearMessages,
  } = useAuthStore();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [burstIds, setBurstIds] = useState<Record<number, boolean>>({});
  const [buttonInteractive, setButtonInteractive] = useState(false);

  const ringRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const btnHoverRef = useRef(false);
  const burstTimersRef = useRef<number[]>([]);

  const isVisible = status === 'unauthenticated' || loginModalOpen || exiting;
  const canDismiss = loginModalOpen && status !== 'unauthenticated' && !exiting;

  useEffect(() => {
    btnHoverRef.current = buttonInteractive;
    if (buttonInteractive && cardRef.current) {
      cardRef.current.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
    }
  }, [buttonInteractive]);

  useEffect(() => {
    if (!isVisible || !canDismiss) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLoginModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isVisible, canDismiss, closeLoginModal]);

  // Smooth 60 FPS crosshair ring follower + gentle card tilt (transform only).
  useEffect(() => {
    if (!isVisible || isReducedOrPerf()) return;
    let rafId = 0;
    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let curX = targetX;
    let curY = targetY;
    let active = !document.hidden;

    const tick = () => {
      rafId = 0;
      if (!active) return;
      curX += (targetX - curX) * 0.14;
      curY += (targetY - curY) * 0.14;

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${(curX - 36).toFixed(1)}px, ${(curY - 36).toFixed(1)}px, 0)`;
      }
      if (cardRef.current && !btnHoverRef.current) {
        const nx = (targetX / Math.max(window.innerWidth, 1) - 0.5) * 2;
        const ny = (targetY / Math.max(window.innerHeight, 1) - 0.5) * 2;
        const rx = (-ny * 3.5).toFixed(2);
        const ry = (nx * 3.5).toFixed(2);
        cardRef.current.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      }
      if (Math.abs(targetX - curX) > 0.25 || Math.abs(targetY - curY) > 0.25) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (active && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      schedule();
    };

    const onVis = () => {
      active = !document.hidden;
      if (!active && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    schedule();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [isVisible]);

  useEffect(() => {
    const timers = burstTimersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.length = 0;
    };
  }, []);

  if (!isVisible) return null;

  const handlePopTarget = (id: number) => {
    if (isReducedOrPerf()) return;
    setBurstIds(prev => ({ ...prev, [id]: true }));
    const t = window.setTimeout(() => {
      setBurstIds(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 520);
    burstTimersRef.current.push(t);
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError(null);
    clearMessages();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearMessages();

    if (!email.trim()) {
      setLocalError('Please enter your email address.');
      return;
    }
    if (mode === 'forgot') {
      await forgotPassword(email);
      return;
    }
    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }
    if (mode === 'signup') {
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters.');
        return;
      }
      await signUp(email, password, username);
    } else {
      await signIn(email, password);
    }
  };

  const handleOAuthClick = (provider: OAuthProvider) => {
    setLocalError(null);
    void signInWithProvider(provider);
  };

  const shownError = localError ?? error;

  return (
    <div
      className={exiting ? 'auth-backdrop is-exiting' : 'auth-backdrop'}
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to Aimetrics"
      data-testid="login-screen"
    >
      {/* Crosshair ring following mouse behind the login card */}
      <div ref={ringRef} className="auth-crosshair-ring" aria-hidden="true">
        <span className="auth-ch-tick auth-ch-tick--t" />
        <span className="auth-ch-tick auth-ch-tick--b" />
        <span className="auth-ch-tick auth-ch-tick--l" />
        <span className="auth-ch-tick auth-ch-tick--r" />
      </div>

      {/* Floating clickable background targets */}
      <div className="auth-targets-layer" aria-hidden="true">
        {TARGET_DOTS.map(dot => {
          const popped = Boolean(burstIds[dot.id]);
          return (
            <button
              key={dot.id}
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => handlePopTarget(dot.id)}
              className={popped ? 'auth-target-dot is-burst' : 'auth-target-dot'}
              style={
                {
                  left: `${dot.xPct}%`,
                  top: `${dot.yPct}%`,
                  width: `${dot.size}px`,
                  height: `${dot.size}px`,
                  animationDelay: `${dot.delay}s`,
                  animationDuration: `${dot.duration}s`,
                } as CSSProperties
              }
            />
          );
        })}
      </div>

      <div
        key={shakeKey > 0 ? `card-shake-${shakeKey}` : 'card'}
        ref={cardRef}
        className={shakeKey > 0 ? 'auth-card auth-card--shake' : 'auth-card'}
      >
        <div className="auth-card-header auth-rise" style={{ '--auth-i': 0 } as CSSProperties}>
          <div>
            <p className="auth-eyebrow">Aimetrics</p>
            <h1 className="auth-title">
              {mode === 'signin'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Reset Password'}
            </h1>
            <p className="auth-tagline">Train. Measure. Master.</p>
          </div>
          {canDismiss && (
            <button
              type="button"
              className="auth-close-btn"
              onClick={closeLoginModal}
              aria-label="Close sign in"
              data-testid="auth-close-btn"
              onMouseEnter={() => setButtonInteractive(true)}
              onMouseLeave={() => setButtonInteractive(false)}
              onFocus={() => setButtonInteractive(true)}
              onBlur={() => setButtonInteractive(false)}
            >
              ×
            </button>
          )}
        </div>

        {/* OAuth Provider Buttons */}
        <div className="auth-oauth-group">
          <button
            type="button"
            className="auth-oauth-btn auth-sweep auth-rise"
            style={{ '--auth-i': 1 } as CSSProperties}
            disabled={busy}
            onClick={() => handleOAuthClick('google')}
            onMouseEnter={() => setButtonInteractive(true)}
            onMouseLeave={() => setButtonInteractive(false)}
            onFocus={() => setButtonInteractive(true)}
            onBlur={() => setButtonInteractive(false)}
            data-testid="auth-oauth-google"
          >
            {oauthProvider === 'google' ? <ReticleSpinner /> : <GoogleIcon />}
            <span>{oauthProvider === 'google' ? 'Opening Google...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            className="auth-oauth-btn auth-sweep auth-rise"
            style={{ '--auth-i': 2 } as CSSProperties}
            disabled={busy}
            onClick={() => handleOAuthClick('github')}
            onMouseEnter={() => setButtonInteractive(true)}
            onMouseLeave={() => setButtonInteractive(false)}
            onFocus={() => setButtonInteractive(true)}
            onBlur={() => setButtonInteractive(false)}
            data-testid="auth-oauth-github"
          >
            {oauthProvider === 'github' ? <ReticleSpinner /> : <GitHubIcon />}
            <span>{oauthProvider === 'github' ? 'Opening GitHub...' : 'Continue with GitHub'}</span>
          </button>

          <button
            type="button"
            className="auth-oauth-btn auth-sweep auth-rise"
            style={{ '--auth-i': 3 } as CSSProperties}
            disabled={busy}
            onClick={() => handleOAuthClick('discord')}
            onMouseEnter={() => setButtonInteractive(true)}
            onMouseLeave={() => setButtonInteractive(false)}
            onFocus={() => setButtonInteractive(true)}
            onBlur={() => setButtonInteractive(false)}
            data-testid="auth-oauth-discord"
          >
            {oauthProvider === 'discord' ? <ReticleSpinner /> : <DiscordIcon />}
            <span>
              {oauthProvider === 'discord' ? 'Opening Discord...' : 'Continue with Discord'}
            </span>
          </button>

          {oauthProvider && (
            <button
              type="button"
              className="auth-cancel-btn"
              onClick={cancelOAuth}
              data-testid="auth-oauth-cancel"
              onMouseEnter={() => setButtonInteractive(true)}
              onMouseLeave={() => setButtonInteractive(false)}
              onFocus={() => setButtonInteractive(true)}
              onBlur={() => setButtonInteractive(false)}
            >
              Cancel Sign-In
            </button>
          )}
        </div>

        <div className="auth-divider auth-rise" style={{ '--auth-i': 4 } as CSSProperties}>
          <span>or email</span>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            className={mode === 'signin' ? 'auth-tab is-active' : 'auth-tab'}
            onClick={() => switchMode('signin')}
            data-testid="auth-tab-signin"
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={mode === 'signup' ? 'auth-tab is-active' : 'auth-tab'}
            onClick={() => switchMode('signup')}
            data-testid="auth-tab-signup"
          >
            Sign Up
          </button>
        </div>

        {!configured && (
          <div className="auth-banner" data-testid="auth-unconfigured-note">
            Auth backend not configured yet. Add Supabase keys to <code>.env</code>, or continue as
            guest to play 100% offline.
          </div>
        )}

        <form onSubmit={e => void handleSubmit(e)} className="auth-form" noValidate>
          {mode === 'signup' && (
            <label className="auth-field">
              <span>Username (optional)</span>
              <input
                type="text"
                autoComplete="username"
                placeholder="VandalMain"
                value={username}
                onChange={e => setUsername(e.target.value)}
                disabled={busy}
              />
            </label>
          )}

          <label className="auth-field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              placeholder="player@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              disabled={busy}
              data-testid="auth-email-input"
            />
          </label>

          {mode !== 'forgot' && (
            <label className="auth-field">
              <span>Password</span>
              <input
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder={mode === 'signup' ? 'At least 8 characters' : '••••••••'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                disabled={busy}
                data-testid="auth-password-input"
              />
            </label>
          )}

          {shownError && (
            <p className="auth-feedback auth-feedback--error" role="alert" data-testid="auth-error">
              {shownError}
            </p>
          )}

          {notice && (
            <p className="auth-feedback auth-feedback--ok" role="status" data-testid="auth-notice">
              {notice}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit-btn auth-sweep auth-rise"
            style={{ '--auth-i': 5 } as CSSProperties}
            disabled={busy}
            onMouseEnter={() => setButtonInteractive(true)}
            onMouseLeave={() => setButtonInteractive(false)}
            onFocus={() => setButtonInteractive(true)}
            onBlur={() => setButtonInteractive(false)}
            data-testid="auth-submit-btn"
          >
            {busy && !oauthProvider ? <ReticleSpinner /> : null}
            <span>
              {busy && !oauthProvider
                ? 'Please wait...'
                : mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
            </span>
          </button>
        </form>

        <div className="auth-links">
          {mode !== 'forgot' ? (
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => switchMode('forgot')}
              data-testid="auth-forgot-btn"
            >
              Forgot password?
            </button>
          ) : (
            <button type="button" className="auth-link-btn" onClick={() => switchMode('signin')}>
              Back to Sign In
            </button>
          )}
        </div>

        <button
          type="button"
          className="auth-guest-btn auth-sweep auth-rise"
          style={{ '--auth-i': 6 } as CSSProperties}
          onClick={continueAsGuest}
          onMouseEnter={() => setButtonInteractive(true)}
          onMouseLeave={() => setButtonInteractive(false)}
          onFocus={() => setButtonInteractive(true)}
          onBlur={() => setButtonInteractive(false)}
          data-testid="auth-guest-btn"
        >
          Continue as guest
        </button>
      </div>
    </div>
  );
}
