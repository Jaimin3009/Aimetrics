-- 001_initial.sql
-- Valo Sens Lab Stage 2 Backend (MOCK RSO / MOCK DATA ONLY)
-- All timestamps are UTC ISO-8601 (TIMESTAMPTZ).

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  display_name TEXT NOT NULL,
  is_mock BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state_hash TEXT PRIMARY KEY,
  csrf_hash TEXT NOT NULL,
  redirect_path TEXT NOT NULL DEFAULT '/',
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_oauth_states_expires_at
  ON oauth_states (expires_at);

CREATE TABLE IF NOT EXISTS mock_rso_accounts (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  mock_subject TEXT NOT NULL UNIQUE,
  game_name TEXT NOT NULL,
  tag_line TEXT NOT NULL,
  region TEXT NOT NULL,
  shard TEXT NOT NULL,
  is_mock BOOLEAN NOT NULL DEFAULT TRUE,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mock_rso_is_mock CHECK (is_mock = TRUE)
);

CREATE TABLE IF NOT EXISTS app_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_sessions_user_id
  ON app_sessions (user_id);

CREATE INDEX IF NOT EXISTS idx_app_sessions_expires_at
  ON app_sessions (expires_at);

CREATE TABLE IF NOT EXISTS consent_records (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  scope TEXT NOT NULL,
  granted BOOLEAN NOT NULL,
  policy_version TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_consent_scope CHECK (
    scope IN ('riot_account_link', 'match_sync', 'public_profile')
  )
);

CREATE INDEX IF NOT EXISTS idx_consent_records_user_scope
  ON consent_records (user_id, scope, recorded_at DESC);

CREATE TABLE IF NOT EXISTS sync_jobs (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  mock_account_id UUID REFERENCES mock_rso_accounts (id) ON DELETE SET NULL,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL,
  is_mock BOOLEAN NOT NULL DEFAULT TRUE,
  matches_synced INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  CONSTRAINT chk_sync_job_type CHECK (job_type IN ('initial', 'incremental')),
  CONSTRAINT chk_sync_job_status CHECK (
    status IN ('queued', 'running', 'completed', 'failed')
  ),
  CONSTRAINT chk_sync_job_is_mock CHECK (is_mock = TRUE)
);

CREATE INDEX IF NOT EXISTS idx_sync_jobs_user_requested
  ON sync_jobs (user_id, requested_at DESC);

CREATE TABLE IF NOT EXISTS public_profiles (
  user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_mock BOOLEAN NOT NULL DEFAULT TRUE,
  visibility JSONB NOT NULL DEFAULT '{
    "showDisplayName": false,
    "showRank": false,
    "showKd": false,
    "showWinRate": false,
    "showMatchCount": false,
    "showTopAgents": false,
    "showTopMaps": false,
    "showRecentMatches": false,
    "showSensitivity": false
  }'::jsonb,
  published_at TIMESTAMPTZ,
  unpublished_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_public_profile_is_mock CHECK (is_mock = TRUE)
);

CREATE INDEX IF NOT EXISTS idx_public_profiles_published_slug
  ON public_profiles (slug)
  WHERE is_published = TRUE;

CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users (id) ON DELETE SET NULL,
  subject_ref TEXT,
  event_type TEXT NOT NULL,
  outcome TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_audit_outcome CHECK (outcome IN ('success', 'denied', 'error'))
);

CREATE INDEX IF NOT EXISTS idx_audit_events_user_created
  ON audit_events (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_events_type_created
  ON audit_events (event_type, created_at DESC);
