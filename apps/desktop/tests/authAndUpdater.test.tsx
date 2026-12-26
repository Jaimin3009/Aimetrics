import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  validateEmail,
  validatePassword,
  isAuthConfigured,
  signInWithEmail,
  saveStoredSession,
  loadStoredSession,
  extractOAuthCallbackParams,
  handleOAuthCallbackUrl,
} from '../src/services/authService';
import {
  isNewerVersion,
  isCriticalRelease,
  checkLatestRelease,
} from '../src/services/updateService';
import { useAuthStore } from '../src/state/useAuthStore';
import { useUpdateStore } from '../src/state/useUpdateStore';
import { LoginScreen } from '../src/components/auth/LoginScreen';
import { UpdateModal } from '../src/components/updater/UpdateModal';

describe('authService', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState({
      status: 'unauthenticated',
      session: null,
      user: null,
      configured: false,
      loginModalOpen: false,
      busy: false,
      error: null,
      notice: null,
    });
  });

  it('validates email and password cleanly', () => {
    expect(validateEmail('')).toBeTruthy();
    expect(validateEmail('bad-email')).toBeTruthy();
    expect(validateEmail('aim@example.com')).toBeNull();
    expect(validatePassword('', false)).toBeTruthy();
    expect(validatePassword('short', true)).toBeTruthy();
    expect(validatePassword('strongpass1', true)).toBeNull();
  });

  it('reports unconfigured cleanly with zero network calls when env is blank', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    expect(isAuthConfigured({ supabaseUrl: '', supabaseAnonKey: '' })).toBe(false);
    const res = await signInWithEmail('aim@example.com', 'password123', {
      supabaseUrl: '',
      supabaseAnonKey: '',
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('not configured');
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('persists and restores auth session in localStorage', () => {
    const sample = {
      accessToken: 'tok-1',
      refreshToken: 'ref-1',
      expiresAtMs: Date.now() + 3600_000,
      user: { id: 'u1', email: 'player@example.com', displayName: 'Ace', avatarUrl: null },
    };
    saveStoredSession(sample);
    expect(loadStoredSession()?.user.displayName).toBe('Ace');
  });

  it('extracts PKCE code and handles cancel/error OAuth callbacks', async () => {
    const ok = extractOAuthCallbackParams('fpsapp://auth/callback?code=abc123');
    expect(ok.isAuthCallback).toBe(true);
    expect(ok.code).toBe('abc123');
    expect(ok.error).toBeNull();

    const cancelled = await handleOAuthCallbackUrl(
      'fpsapp://auth/callback?error=access_denied&error_description=User+cancelled'
    );
    expect(cancelled.ok).toBe(false);
    expect(cancelled.cancelled).toBe(true);

    const ignored = extractOAuthCallbackParams('https://example.com/other?code=nope');
    expect(ignored.isAuthCallback).toBe(false);
  });

  it('LoginScreen renders Google, GitHub, Discord, Guest buttons and handles cancel/validation', () => {
    render(<LoginScreen />);
    expect(screen.getByTestId('login-screen')).toBeInTheDocument();
    expect(screen.getByTestId('auth-oauth-google')).toBeInTheDocument();
    expect(screen.getByTestId('auth-oauth-github')).toBeInTheDocument();
    expect(screen.getByTestId('auth-oauth-discord')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('auth-submit-btn'));
    expect(screen.getByTestId('auth-error')).toHaveTextContent('email');

    fireEvent.click(screen.getByTestId('auth-guest-btn'));
    expect(useAuthStore.getState().status).toBe('guest');
  });
});

describe('updateService & UpdateModal', () => {
  beforeEach(() => {
    localStorage.clear();
    useUpdateStore.setState({
      status: 'idle',
      currentVersion: '1.0.0',
      configured: true,
      release: null,
      progress: null,
      downloadedBlob: null,
      error: null,
      modalOpen: false,
    });
  });

  it('compares semantic versions and detects [CRITICAL] releases', () => {
    expect(isNewerVersion('1.0.0', 'v1.1.0')).toBe(true);
    expect(isNewerVersion('v1.2.0', 'v1.2.0')).toBe(false);
    expect(isNewerVersion('2.0.0', 'v1.9.9')).toBe(false);
    expect(isCriticalRelease('v1.1.0', 'Security fix [CRITICAL]')).toBe(true);
    expect(isCriticalRelease('v1.1.0', 'Regular polish')).toBe(false);
  });

  it('fails silently when unconfigured or network fails', async () => {
    expect(await checkLatestRelease({ owner: '', repo: '', currentVersion: '1.0.0' })).toBeNull();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'));
    expect(
      await checkLatestRelease({ owner: 'foo', repo: 'bar', currentVersion: '1.0.0' })
    ).toBeNull();
    fetchSpy.mockRestore();
  });

  it('hides Remind Me Later for [CRITICAL] releases and shows Restart & Install when ready', () => {
    useUpdateStore.setState({
      status: 'available',
      modalOpen: true,
      release: {
        version: '1.1.0',
        tagName: 'v1.1.0',
        name: 'Aimetrics v1.1.0',
        changelog: 'Important fix [CRITICAL]',
        htmlUrl: 'https://github.com/example/aimetrics/releases/tag/v1.1.0',
        isCritical: true,
        asset: null,
      },
    });
    const { rerender } = render(<UpdateModal />);
    expect(screen.getByTestId('update-version-diff')).toHaveTextContent('v1.0.0 → v1.1.0');
    expect(screen.getByTestId('update-critical-badge')).toBeInTheDocument();
    expect(screen.queryByTestId('update-later-btn')).toBeNull();

    useUpdateStore.setState({ status: 'ready' });
    rerender(<UpdateModal />);
    expect(screen.getByTestId('update-restart-btn')).toBeInTheDocument();
  });
});
