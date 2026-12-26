import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';

export type OAuthProvider = 'google' | 'github' | 'discord';

export const OAUTH_REDIRECT_URL = 'fpsapp://auth/callback';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly avatarUrl: string | null;
}

export interface AuthSession {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAtMs: number;
  readonly user: AuthUser;
}

export interface AuthResult<T = AuthSession> {
  readonly ok: boolean;
  readonly data?: T;
  readonly error?: string;
  readonly cancelled?: boolean;
}

export interface AuthConfig {
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
}

const SESSION_STORAGE_KEY = 'aimetrics-auth-session';
const GUEST_STORAGE_KEY = 'aimetrics-auth-guest';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getAuthConfig(): AuthConfig {
  const url = String(import.meta.env?.['VITE_SUPABASE_URL'] ?? '')
    .trim()
    .replace(/\/+$/, '');
  const anonKey = String(import.meta.env?.['VITE_SUPABASE_ANON_KEY'] ?? '').trim();
  return { supabaseUrl: url, supabaseAnonKey: anonKey };
}

export function isAuthConfigured(config: AuthConfig = getAuthConfig()): boolean {
  return config.supabaseUrl.startsWith('https://') && config.supabaseAnonKey.length > 0;
}

export function getSupabaseClient(config: AuthConfig = getAuthConfig()): SupabaseClient | null {
  if (!isAuthConfigured(config)) return null;
  const cacheKey = `${config.supabaseUrl}|${config.supabaseAnonKey}`;
  if (cachedClient && cachedKey === cacheKey) return cachedClient;
  cachedClient = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storage: typeof localStorage !== 'undefined' ? localStorage : undefined,
    },
  });
  cachedKey = cacheKey;
  return cachedClient;
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Please enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Please enter a valid email address.';
  return null;
}

export function validatePassword(password: string, isSignUp: boolean): string | null {
  if (!password) return 'Please enter your password.';
  if (isSignUp && password.length < 8) return 'Password must be at least 8 characters.';
  return null;
}

function toAuthUser(user: User): AuthUser {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawName =
    typeof meta['full_name'] === 'string'
      ? meta['full_name']
      : typeof meta['name'] === 'string'
        ? meta['name']
        : typeof meta['username'] === 'string'
          ? meta['username']
          : typeof meta['preferred_username'] === 'string'
            ? meta['preferred_username']
            : '';
  const email = user.email ?? '';
  const displayName = rawName.trim() || email.split('@')[0] || 'Player';
  const rawAvatar =
    typeof meta['avatar_url'] === 'string'
      ? meta['avatar_url']
      : typeof meta['picture'] === 'string'
        ? meta['picture']
        : '';
  const avatarUrl = rawAvatar.startsWith('https://') ? rawAvatar : null;
  return { id: user.id, email, displayName, avatarUrl };
}

function toAuthSession(session: Session): AuthSession {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAtMs: session.expires_at ? session.expires_at * 1000 : Date.now() + 3600_000,
    user: toAuthUser(session.user),
  };
}

function mapAuthError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('invalid login credentials')) return 'Incorrect email or password.';
  if (msg.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }
  if (msg.includes('user already registered') || msg.includes('already exists')) {
    return 'An account with this email already exists.';
  }
  if (msg.includes('weak') || msg.includes('password should be')) {
    return 'Password is too weak. Use at least 8 characters.';
  }
  if (msg.includes('access_denied') || msg.includes('cancel')) {
    return 'Sign-in was cancelled.';
  }
  if (msg.includes('provider is not enabled')) {
    return 'This provider is not enabled in Supabase Auth yet.';
  }
  return rawMessage || 'Authentication failed. Please try again.';
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.accessToken || !parsed?.refreshToken || !parsed?.user?.id) return null;
    return {
      ...parsed,
      user: {
        ...parsed.user,
        avatarUrl: parsed.user.avatarUrl ?? null,
      },
    };
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  try {
    if (session) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      localStorage.removeItem(GUEST_STORAGE_KEY);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isGuestModeStored(): boolean {
  try {
    return localStorage.getItem(GUEST_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGuestModeStored(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(GUEST_STORAGE_KEY, '1');
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.removeItem(GUEST_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
  config: AuthConfig = getAuthConfig()
): Promise<AuthResult> {
  const emailErr = validateEmail(email);
  if (emailErr) return { ok: false, error: emailErr };
  const passErr = validatePassword(password, false);
  if (passErr) return { ok: false, error: passErr };
  const client = getSupabaseClient(config);
  if (!client) {
    return {
      ok: false,
      error: 'Account login is not configured yet. Add Supabase keys to .env or continue as guest.',
    };
  }
  if (!isOnline()) {
    return { ok: false, error: 'No internet connection. Continue as guest to play offline.' };
  }
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error || !data.session) {
    return { ok: false, error: mapAuthError(error?.message ?? 'Sign in failed.') };
  }
  const session = toAuthSession(data.session);
  saveStoredSession(session);
  return { ok: true, data: session };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  username: string,
  config: AuthConfig = getAuthConfig()
): Promise<AuthResult<AuthSession | null>> {
  const emailErr = validateEmail(email);
  if (emailErr) return { ok: false, error: emailErr };
  const passErr = validatePassword(password, true);
  if (passErr) return { ok: false, error: passErr };
  const client = getSupabaseClient(config);
  if (!client) {
    return {
      ok: false,
      error:
        'Account sign-up is not configured yet. Add Supabase keys to .env or continue as guest.',
    };
  }
  if (!isOnline()) {
    return { ok: false, error: 'No internet connection. Continue as guest to play offline.' };
  }
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: username.trim() ? { username: username.trim(), full_name: username.trim() } : {},
    },
  });
  if (error) {
    return { ok: false, error: mapAuthError(error.message) };
  }
  if (data.session) {
    const session = toAuthSession(data.session);
    saveStoredSession(session);
    return { ok: true, data: session };
  }
  return { ok: true, data: null };
}

export async function sendPasswordReset(
  email: string,
  config: AuthConfig = getAuthConfig()
): Promise<AuthResult<void>> {
  const emailErr = validateEmail(email);
  if (emailErr) return { ok: false, error: emailErr };
  const client = getSupabaseClient(config);
  if (!client) {
    return { ok: false, error: 'Password reset requires Supabase keys in .env.' };
  }
  if (!isOnline()) {
    return { ok: false, error: 'No internet connection.' };
  }
  const { error } = await client.auth.resetPasswordForEmail(email.trim());
  if (error) return { ok: false, error: mapAuthError(error.message) };
  return { ok: true };
}

export async function startOAuthSignIn(
  provider: OAuthProvider,
  config: AuthConfig = getAuthConfig()
): Promise<AuthResult<string>> {
  const client = getSupabaseClient(config);
  if (!client) {
    return {
      ok: false,
      error: 'OAuth is not configured yet. Add Supabase keys to .env or continue as guest.',
    };
  }
  if (!isOnline()) {
    return { ok: false, error: 'No internet connection. Continue as guest to play offline.' };
  }

  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: OAUTH_REDIRECT_URL,
      skipBrowserRedirect: true,
    },
  });

  if (error || !data?.url) {
    return { ok: false, error: mapAuthError(error?.message ?? 'Could not start OAuth sign-in.') };
  }

  try {
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(data.url);
    } else if (typeof window !== 'undefined') {
      window.open(data.url, '_blank', 'noopener,noreferrer');
    }
    return { ok: true, data: data.url };
  } catch {
    return { ok: false, error: 'Could not open your system browser. Please try again.' };
  }
}

export function extractOAuthCallbackParams(rawUrl: string): {
  code: string | null;
  error: string | null;
  isAuthCallback: boolean;
} {
  try {
    const parsed = new URL(rawUrl);
    const isAuthCallback =
      parsed.protocol === 'fpsapp:' &&
      (parsed.hostname === 'auth' || parsed.pathname.includes('auth/callback'));
    if (!isAuthCallback) {
      return { code: null, error: null, isAuthCallback: false };
    }
    const err =
      parsed.searchParams.get('error_description') ?? parsed.searchParams.get('error') ?? null;
    const code = parsed.searchParams.get('code');
    return { code, error: err, isAuthCallback: true };
  } catch {
    return { code: null, error: null, isAuthCallback: false };
  }
}

export async function handleOAuthCallbackUrl(
  rawUrl: string,
  config: AuthConfig = getAuthConfig()
): Promise<AuthResult> {
  const { code, error, isAuthCallback } = extractOAuthCallbackParams(rawUrl);
  if (!isAuthCallback) {
    return { ok: false, error: 'Ignored non-auth callback URL.' };
  }
  if (error) {
    return {
      ok: false,
      cancelled: /cancel|access_denied/i.test(error),
      error: mapAuthError(decodeURIComponent(error.replace(/\+/g, ' '))),
    };
  }
  if (!code) {
    return { ok: false, error: 'Missing authorization code in callback.' };
  }
  const client = getSupabaseClient(config);
  if (!client) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }
  const { data, error: exchangeError } = await client.auth.exchangeCodeForSession(code);
  if (exchangeError || !data.session) {
    return {
      ok: false,
      error: mapAuthError(exchangeError?.message ?? 'Could not complete sign-in.'),
    };
  }
  const session = toAuthSession(data.session);
  saveStoredSession(session);
  return { ok: true, data: session };
}

export async function restoreSupabaseSession(
  config: AuthConfig = getAuthConfig()
): Promise<AuthSession | null> {
  const client = getSupabaseClient(config);
  if (client) {
    try {
      const { data } = await client.auth.getSession();
      if (data.session) {
        const mapped = toAuthSession(data.session);
        saveStoredSession(mapped);
        return mapped;
      }
    } catch {
      // fall through to stored session
    }
  }
  return loadStoredSession();
}

export async function signOutSession(config: AuthConfig = getAuthConfig()): Promise<void> {
  saveStoredSession(null);
  setGuestModeStored(false);
  const client = getSupabaseClient(config);
  if (client && isOnline()) {
    try {
      await client.auth.signOut();
    } catch {
      // local session already cleared
    }
  }
}

export async function subscribeOAuthDeepLinks(
  onCallbackUrl: (url: string) => void
): Promise<() => void> {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) {
    return () => {
      // noop outside Tauri
    };
  }
  try {
    const deepLink = await import('@tauri-apps/plugin-deep-link');
    const initial = await deepLink.getCurrent().catch(() => null);
    if (initial && initial.length > 0) {
      for (const u of initial) {
        if (extractOAuthCallbackParams(u).isAuthCallback) {
          onCallbackUrl(u);
          break;
        }
      }
    }
    const unlisten = await deepLink.onOpenUrl(urls => {
      for (const u of urls) {
        if (extractOAuthCallbackParams(u).isAuthCallback) {
          onCallbackUrl(u);
          break;
        }
      }
    });
    return unlisten;
  } catch {
    return () => {
      // ignore deep-link subscription errors
    };
  }
}
