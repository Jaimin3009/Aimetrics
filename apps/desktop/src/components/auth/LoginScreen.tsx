import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuthStore } from '../../state/useAuthStore';

type AuthMode = 'signin' | 'signup' | 'forgot';

export function LoginScreen() {
  const {
    status,
    configured,
    loginModalOpen,
    busy,
    error,
    notice,
    signIn,
    signUp,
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

  const isVisible = status === 'unauthenticated' || loginModalOpen;
  const canDismiss = loginModalOpen && status !== 'unauthenticated';

  useEffect(() => {
    if (!isVisible || !canDismiss) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLoginModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isVisible, canDismiss, closeLoginModal]);

  if (!isVisible) return null;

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

  const shownError = localError ?? error;

  return (
    <div
      className="auth-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to Aimetrics"
      data-testid="login-screen"
    >
      <div className="auth-card">
        <div className="auth-card-header">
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
            >
              ×
            </button>
          )}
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
            Guest to play 100% offline.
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
            className="auth-submit-btn"
            disabled={busy}
            data-testid="auth-submit-btn"
          >
            {busy
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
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

        <div className="auth-divider">
          <span>or</span>
        </div>

        <button
          type="button"
          className="auth-guest-btn"
          onClick={continueAsGuest}
          disabled={busy}
          data-testid="auth-guest-btn"
        >
          Continue as Guest (Offline Mode)
        </button>
      </div>
    </div>
  );
}
