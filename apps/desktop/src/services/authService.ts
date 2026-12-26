/**
 * Lightweight Supabase Auth client using GoTrue REST endpoints directly via fetch.
 * Zero extra npm dependencies (~4 KB) — no Realtime/Storage/PostgREST baggage.
 * When VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY are blank, zero network calls occur.
 */

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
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
}

export interface AuthConfig {
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
}

const SESSION_STORAGE_KEY = 'aimetrics-auth-session';
const GUEST_STORAGE_KEY = 'aimetrics-auth-guest';
const REFRESH_MARGIN_MS = 60_000;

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

function toDisplayName(email: string, metadata?: Record<string, unknown>): string {
  const metaName =
    typeof metadata?.['username'] === 'string'
      ? metadata['username']
      : typeof metadata?.['full_name'] === 'string'
        ? metadata['full_name']
        : '';
  const cleaned = metaName.trim();
  if (cleaned) return cleaned;
  const localPart = email.split('@')[0] ?? 'Player';
  return localPart || 'Player';
}

function mapSupabaseError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('invalid login credentials')) return 'Incorrect email or password.';
  if (msg.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }
  if (msg.includes('user already registered') || msg.includes('already exists')) {
    return 'An account with this email already exists.';
  }
  if (msg.includes('weak') || msg.includes('password should be')) {
    return 'Password is too weak. Use at least 8 characters with letters and numbers.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return rawMessage || 'Authentication failed. Please try again.';
}

function parseSessionPayload(payload: Record<string, unknown>): AuthSession | null {
  const accessToken = typeof payload['access_token'] === 'string' ? payload['access_token'] : '';
  const refreshToken = typeof payload['refresh_token'] === 'string' ? payload['refresh_token'] : '';
  const expiresIn = typeof payload['expires_in'] === 'number' ? payload['expires_in'] : 3600;
  const userObj = payload['user'] as Record<string, unknown> | undefined;
  const id = typeof userObj?.['id'] === 'string' ? userObj['id'] : '';
  const email = typeof userObj?.['email'] === 'string' ? userObj['email'] : '';
  if (!accessToken || !refreshToken || !id || !email) return null;
  const metadata = userObj?.['user_metadata'] as Record<string, unknown> | undefined;
  return {
    accessToken,
    refreshToken,
    expiresAtMs: Date.now() + expiresIn * 1000,
    user: { id, email, displayName: toDisplayName(email, metadata) },
  };
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.accessToken || !parsed?.refreshToken || !parsed?.user?.email) return null;
    return parsed;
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

async function authFetch(
  path: string,
  body: Record<string, unknown>,
  accessToken?: string,
  config: AuthConfig = getAuthConfig()
): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: config.supabaseAnonKey,
  };
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }
  const response = await fetch(`${config.supabaseUrl}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  let json: Record<string, unknown>;
  try {
    json = (await response.json()) as Record<string, unknown>;
  } catch {
    json = {};
  }
  return { ok: response.ok, status: response.status, json };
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
  if (!isAuthConfigured(config)) {
    return {
      ok: false,
      error:
        'Account login is not configured yet. Set VITE_SUPABASE_URL & ANON_KEY or continue as Guest.',
    };
  }
  if (!isOnline()) {
    return { ok: false, error: 'No internet connection. Continue as Guest to play offline.' };
  }
  try {
    const res = await authFetch(
      '/auth/v1/token?grant_type=password',
      { email: email.trim(), password },
      undefined,
      config
    );
    if (!res.ok) {
      const msg = String(
        res.json['error_description'] ?? res.json['msg'] ?? res.json['error'] ?? ''
      );
      return { ok: false, error: mapSupabaseError(msg) };
    }
    const session = parseSessionPayload(res.json);
    if (!session) return { ok: false, error: 'Received an invalid session response.' };
    saveStoredSession(session);
    return { ok: true, data: session };
  } catch {
    return { ok: false, error: 'Could not reach auth server. Check your internet connection.' };
  }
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
  if (!isAuthConfigured(config)) {
    return {
      ok: false,
      error:
        'Account sign-up is not configured yet. Set VITE_SUPABASE_URL & ANON_KEY or continue as Guest.',
    };
  }
  if (!isOnline()) {
    return { ok: false, error: 'No internet connection. Continue as Guest to play offline.' };
  }
  try {
    const res = await authFetch(
      '/auth/v1/signup',
      {
        email: email.trim(),
        password,
        data: username.trim() ? { username: username.trim() } : {},
      },
      undefined,
      config
    );
    if (!res.ok) {
      const msg = String(
        res.json['error_description'] ?? res.json['msg'] ?? res.json['error'] ?? ''
      );
      return { ok: false, error: mapSupabaseError(msg) };
    }
    const session = parseSessionPayload(res.json);
    if (session) {
      saveStoredSession(session);
      return { ok: true, data: session };
    }
    // Supabase returns user without session when email confirmation is enabled.
    return { ok: true, data: null };
  } catch {
    return { ok: false, error: 'Could not reach auth server. Check your internet connection.' };
  }
}

export async function sendPasswordReset(
  email: string,
  config: AuthConfig = getAuthConfig()
): Promise<AuthResult<void>> {
  const emailErr = validateEmail(email);
  if (emailErr) return { ok: false, error: emailErr };
  if (!isAuthConfigured(config)) {
    return { ok: false, error: 'Password reset requires Supabase credentials in .env.' };
  }
  if (!isOnline()) {
    return { ok: false, error: 'No internet connection.' };
  }
  try {
    const res = await authFetch('/auth/v1/recover', { email: email.trim() }, undefined, config);
    if (!res.ok) {
      const msg = String(res.json['msg'] ?? res.json['error_description'] ?? '');
      return { ok: false, error: mapSupabaseError(msg) };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not reach auth server.' };
  }
}

export async function refreshStoredSession(
  existing: AuthSession,
  config: AuthConfig = getAuthConfig()
): Promise<AuthSession | null> {
  if (existing.expiresAtMs - Date.now() > REFRESH_MARGIN_MS) {
    return existing;
  }
  if (!isAuthConfigured(config) || !isOnline()) {
    return existing;
  }
  try {
    const res = await authFetch(
      '/auth/v1/token?grant_type=refresh_token',
      { refresh_token: existing.refreshToken },
      undefined,
      config
    );
    if (!res.ok) {
      saveStoredSession(null);
      return null;
    }
    const next = parseSessionPayload(res.json);
    if (next) saveStoredSession(next);
    return next;
  } catch {
    return existing;
  }
}

export async function signOutSession(
  session: AuthSession | null,
  config: AuthConfig = getAuthConfig()
): Promise<void> {
  saveStoredSession(null);
  setGuestModeStored(false);
  if (session && isAuthConfigured(config) && isOnline()) {
    try {
      await authFetch('/auth/v1/logout', {}, session.accessToken, config);
    } catch {
      // local session already cleared
    }
  }
}
