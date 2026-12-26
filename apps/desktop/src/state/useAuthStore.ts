import { create } from 'zustand';
import {
  extractOAuthCallbackParams,
  handleOAuthCallbackUrl,
  isAuthConfigured,
  isGuestModeStored,
  loadStoredSession,
  restoreSupabaseSession,
  sendPasswordReset,
  setGuestModeStored,
  signInWithEmail,
  signOutSession,
  signUpWithEmail,
  startOAuthSignIn,
  subscribeOAuthDeepLinks,
  type AuthSession,
  type AuthUser,
  type OAuthProvider,
} from '../services/authService';

export type AuthStatus = 'checking' | 'unauthenticated' | 'authenticated' | 'guest';

const OAUTH_TIMEOUT_MS = 90_000;
let oauthTimer: ReturnType<typeof setTimeout> | null = null;
let unlistenDeepLink: (() => void) | null = null;

function clearOAuthTimer() {
  if (oauthTimer !== null) {
    clearTimeout(oauthTimer);
    oauthTimer = null;
  }
}

interface AuthState {
  status: AuthStatus;
  session: AuthSession | null;
  user: AuthUser | null;
  configured: boolean;
  loginModalOpen: boolean;
  busy: boolean;
  oauthProvider: OAuthProvider | null;
  error: string | null;
  notice: string | null;
  shakeKey: number;
  exiting: boolean;

  hydrate: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, username: string) => Promise<boolean>;
  signInWithProvider: (provider: OAuthProvider) => Promise<boolean>;
  cancelOAuth: () => void;
  forgotPassword: (email: string) => Promise<boolean>;
  continueAsGuest: () => void;
  signOut: () => Promise<void>;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  clearMessages: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'checking',
  session: null,
  user: null,
  configured: isAuthConfigured(),
  loginModalOpen: false,
  busy: false,
  oauthProvider: null,
  error: null,
  notice: null,
  shakeKey: 0,
  exiting: false,

  hydrate: async () => {
    const stored = loadStoredSession();
    if (stored) {
      set({
        status: 'authenticated',
        session: stored,
        user: stored.user,
        configured: isAuthConfigured(),
      });
    } else if (isGuestModeStored()) {
      set({ status: 'guest', session: null, user: null, configured: isAuthConfigured() });
    } else {
      set({ status: 'unauthenticated', session: null, user: null, configured: isAuthConfigured() });
    }

    // Wire deep-link listener once for OAuth PKCE callbacks.
    if (!unlistenDeepLink) {
      unlistenDeepLink = await subscribeOAuthDeepLinks(url => {
        if (!extractOAuthCallbackParams(url).isAuthCallback) return;
        clearOAuthTimer();
        set({ busy: true, error: null, notice: 'Completing sign-in...' });
        void handleOAuthCallbackUrl(url).then(res => {
          if (!res.ok || !res.data) {
            set(s => ({
              busy: false,
              oauthProvider: null,
              notice: null,
              error: res.error ?? 'Sign-in could not be completed.',
              shakeKey: s.shakeKey + 1,
            }));
            return;
          }
          set({
            busy: false,
            oauthProvider: null,
            notice: null,
            error: null,
            exiting: true,
            session: res.data,
            user: res.data.user,
          });
          setTimeout(() => {
            set({ status: 'authenticated', loginModalOpen: false, exiting: false });
          }, 420);
        });
      });
    }

    // Silently verify/refresh persisted Supabase session in background.
    if (stored) {
      const refreshed = await restoreSupabaseSession();
      if (refreshed) {
        set({ status: 'authenticated', session: refreshed, user: refreshed.user });
      }
    }
  },

  signIn: async (email, password) => {
    set({ busy: true, oauthProvider: null, error: null, notice: null });
    const res = await signInWithEmail(email, password);
    if (!res.ok || !res.data) {
      set(s => ({
        busy: false,
        error: res.error ?? 'Sign in failed.',
        shakeKey: s.shakeKey + 1,
      }));
      return false;
    }
    set({
      busy: false,
      exiting: true,
      session: res.data,
      user: res.data.user,
      error: null,
      notice: null,
    });
    setTimeout(() => {
      set({ status: 'authenticated', loginModalOpen: false, exiting: false });
    }, 420);
    return true;
  },

  signUp: async (email, password, username) => {
    set({ busy: true, oauthProvider: null, error: null, notice: null });
    const res = await signUpWithEmail(email, password, username);
    if (!res.ok) {
      set(s => ({
        busy: false,
        error: res.error ?? 'Sign up failed.',
        shakeKey: s.shakeKey + 1,
      }));
      return false;
    }
    if (res.data) {
      set({
        busy: false,
        exiting: true,
        session: res.data,
        user: res.data.user,
        error: null,
        notice: null,
      });
      setTimeout(() => {
        set({ status: 'authenticated', loginModalOpen: false, exiting: false });
      }, 420);
      return true;
    }
    set({
      busy: false,
      notice: 'Account created! Check your email to confirm, then sign in.',
      error: null,
    });
    return true;
  },

  signInWithProvider: async provider => {
    clearOAuthTimer();
    set({ busy: true, oauthProvider: provider, error: null, notice: null });
    const res = await startOAuthSignIn(provider);
    if (!res.ok) {
      set(s => ({
        busy: false,
        oauthProvider: null,
        error: res.error ?? 'Could not start sign-in.',
        shakeKey: s.shakeKey + 1,
      }));
      return false;
    }
    set({
      notice: `Finish signing in with ${provider[0]!.toUpperCase()}${provider.slice(1)} in your browser...`,
    });
    oauthTimer = setTimeout(() => {
      if (get().oauthProvider === provider && get().busy) {
        set(s => ({
          busy: false,
          oauthProvider: null,
          notice: null,
          error: 'Sign-in timed out. Please try again or continue as guest.',
          shakeKey: s.shakeKey + 1,
        }));
      }
    }, OAUTH_TIMEOUT_MS);
    return true;
  },

  cancelOAuth: () => {
    clearOAuthTimer();
    set(s => ({
      busy: false,
      oauthProvider: null,
      notice: null,
      error: 'Sign-in cancelled.',
      shakeKey: s.shakeKey + 1,
    }));
  },

  forgotPassword: async email => {
    set({ busy: true, error: null, notice: null });
    const res = await sendPasswordReset(email);
    if (!res.ok) {
      set(s => ({
        busy: false,
        error: res.error ?? 'Could not send reset email.',
        shakeKey: s.shakeKey + 1,
      }));
      return false;
    }
    set({
      busy: false,
      notice: 'Password reset link sent. Check your inbox.',
      error: null,
    });
    return true;
  },

  continueAsGuest: () => {
    clearOAuthTimer();
    setGuestModeStored(true);
    set({
      busy: false,
      oauthProvider: null,
      status: 'guest',
      session: null,
      user: null,
      loginModalOpen: false,
      error: null,
      notice: null,
      exiting: false,
    });
  },

  signOut: async () => {
    clearOAuthTimer();
    await signOutSession();
    set({
      status: 'unauthenticated',
      session: null,
      user: null,
      loginModalOpen: false,
      busy: false,
      oauthProvider: null,
      error: null,
      notice: null,
      exiting: false,
    });
  },

  openLoginModal: () => set({ loginModalOpen: true, error: null, notice: null }),
  closeLoginModal: () => {
    clearOAuthTimer();
    set({ loginModalOpen: false, busy: false, oauthProvider: null, error: null, notice: null });
  },
  clearMessages: () => set({ error: null, notice: null }),
}));
