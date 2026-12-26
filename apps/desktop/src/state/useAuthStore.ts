import { create } from 'zustand';
import {
  isAuthConfigured,
  isGuestModeStored,
  loadStoredSession,
  refreshStoredSession,
  sendPasswordReset,
  setGuestModeStored,
  signInWithEmail,
  signOutSession,
  signUpWithEmail,
  type AuthSession,
  type AuthUser,
} from '../services/authService';

export type AuthStatus = 'checking' | 'unauthenticated' | 'authenticated' | 'guest';

interface AuthState {
  status: AuthStatus;
  session: AuthSession | null;
  user: AuthUser | null;
  configured: boolean;
  loginModalOpen: boolean;
  busy: boolean;
  error: string | null;
  notice: string | null;

  hydrate: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, username: string) => Promise<boolean>;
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
  error: null,
  notice: null,

  hydrate: async () => {
    const stored = loadStoredSession();
    if (stored) {
      // Show app immediately without waiting on network refresh.
      set({
        status: 'authenticated',
        session: stored,
        user: stored.user,
        configured: isAuthConfigured(),
      });
      const refreshed = await refreshStoredSession(stored);
      if (refreshed) {
        set({ status: 'authenticated', session: refreshed, user: refreshed.user });
      } else {
        set({ status: 'unauthenticated', session: null, user: null });
      }
      return;
    }
    if (isGuestModeStored()) {
      set({ status: 'guest', session: null, user: null, configured: isAuthConfigured() });
      return;
    }
    set({ status: 'unauthenticated', session: null, user: null, configured: isAuthConfigured() });
  },

  signIn: async (email, password) => {
    set({ busy: true, error: null, notice: null });
    const res = await signInWithEmail(email, password);
    if (!res.ok || !res.data) {
      set({ busy: false, error: res.error ?? 'Sign in failed.' });
      return false;
    }
    set({
      busy: false,
      status: 'authenticated',
      session: res.data,
      user: res.data.user,
      loginModalOpen: false,
      error: null,
      notice: null,
    });
    return true;
  },

  signUp: async (email, password, username) => {
    set({ busy: true, error: null, notice: null });
    const res = await signUpWithEmail(email, password, username);
    if (!res.ok) {
      set({ busy: false, error: res.error ?? 'Sign up failed.' });
      return false;
    }
    if (res.data) {
      set({
        busy: false,
        status: 'authenticated',
        session: res.data,
        user: res.data.user,
        loginModalOpen: false,
        error: null,
        notice: null,
      });
      return true;
    }
    set({
      busy: false,
      notice: 'Account created! Check your email to confirm, then sign in.',
      error: null,
    });
    return true;
  },

  forgotPassword: async email => {
    set({ busy: true, error: null, notice: null });
    const res = await sendPasswordReset(email);
    if (!res.ok) {
      set({ busy: false, error: res.error ?? 'Could not send reset email.' });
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
    setGuestModeStored(true);
    set({
      status: 'guest',
      session: null,
      user: null,
      loginModalOpen: false,
      error: null,
      notice: null,
    });
  },

  signOut: async () => {
    const { session } = get();
    await signOutSession(session);
    set({
      status: 'unauthenticated',
      session: null,
      user: null,
      loginModalOpen: false,
      error: null,
      notice: null,
    });
  },

  openLoginModal: () => set({ loginModalOpen: true, error: null, notice: null }),
  closeLoginModal: () => set({ loginModalOpen: false, error: null, notice: null }),
  clearMessages: () => set({ error: null, notice: null }),
}));
