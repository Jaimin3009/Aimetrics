-- Stage 1 initial schema for Valo Sens Lab (offline-first SQLite).
-- Connection pragmas: foreign keys enforced, WAL journal mode.
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- Per-profile aim settings (key/value JSON). eDPI is never stored here;
-- it is always computed as DPI * sens (Section 1.1 / D7).
CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
);

-- Player profiles. No typed eDPI column (computed, never stored).
CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    game TEXT NOT NULL DEFAULT 'VALORANT',
    dpi INTEGER NOT NULL,
    sens REAL NOT NULL,
    count_scale REAL NOT NULL DEFAULT 1.0,
    mousepad TEXT,
    aim_style TEXT,
    agent TEXT,
    playstyle TEXT,
    weaknesses_json TEXT,
    hfov_deg REAL NOT NULL DEFAULT 103.0,
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS calibrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK(kind IN ('training', 'sens_block', 'diagnostic')),
    mode TEXT NOT NULL,
    sens_used REAL NOT NULL,
    hfov_deg REAL NOT NULL,
    input_mode TEXT NOT NULL,
    refresh_hz INTEGER NOT NULL,
    seed INTEGER NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    duration_ms INTEGER NOT NULL,
    paused_ms INTEGER NOT NULL DEFAULT 0,
    low_fps INTEGER NOT NULL DEFAULT 0,
    engine_version TEXT NOT NULL,
    app_version TEXT NOT NULL,
    params_json TEXT
);

CREATE TABLE IF NOT EXISTS trials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    idx INTEGER NOT NULL,
    outcome TEXT NOT NULL CHECK(outcome IN ('hit', 'miss', 'timeout', 'invalid')),
    metrics_json TEXT,
    trajectory_blob BLOB
);

CREATE TABLE IF NOT EXISTS session_results (
    session_id INTEGER PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
    score REAL NOT NULL,
    accuracy REAL NOT NULL,
    summary_json TEXT
);

CREATE TABLE IF NOT EXISTS sens_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    preset TEXT NOT NULL,
    candidates_json TEXT NOT NULL,
    blind INTEGER NOT NULL DEFAULT 0,
    rounds INTEGER NOT NULL,
    weights_json TEXT,
    order_json TEXT,
    label_map_json TEXT,
    status TEXT NOT NULL,
    progress_json TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    completed_at TEXT
);

CREATE TABLE IF NOT EXISTS sens_blocks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id INTEGER NOT NULL REFERENCES sens_runs(id) ON DELETE CASCADE,
    candidate_sens REAL NOT NULL,
    label TEXT,
    round INTEGER NOT NULL,
    position INTEGER NOT NULL,
    session_id INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
    status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sens_analysis (
    run_id INTEGER PRIMARY KEY REFERENCES sens_runs(id) ON DELETE CASCADE,
    composite_json TEXT NOT NULL,
    confidence TEXT NOT NULL,
    recommendation_json TEXT,
    warnings_json TEXT,
    algorithm_version TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS personal_bests (
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,
    config_hash TEXT NOT NULL,
    best_score REAL NOT NULL,
    session_id INTEGER REFERENCES sessions(id) ON DELETE SET NULL,
    PRIMARY KEY (profile_id, mode, config_hash)
);

CREATE TABLE IF NOT EXISTS training_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    plan_date TEXT NOT NULL,
    plan_json TEXT NOT NULL,
    completed_json TEXT
);

CREATE TABLE IF NOT EXISTS diagnostics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Indexes on every foreign key.
CREATE INDEX IF NOT EXISTS idx_calibrations_profile_id ON calibrations(profile_id);
CREATE INDEX IF NOT EXISTS idx_sessions_profile_id ON sessions(profile_id);
CREATE INDEX IF NOT EXISTS idx_trials_session_id ON trials(session_id);
CREATE INDEX IF NOT EXISTS idx_sens_runs_profile_id ON sens_runs(profile_id);
CREATE INDEX IF NOT EXISTS idx_sens_blocks_run_id ON sens_blocks(run_id);
CREATE INDEX IF NOT EXISTS idx_sens_blocks_session_id ON sens_blocks(session_id);
CREATE INDEX IF NOT EXISTS idx_personal_bests_profile_id ON personal_bests(profile_id);
CREATE INDEX IF NOT EXISTS idx_personal_bests_session_id ON personal_bests(session_id);
CREATE INDEX IF NOT EXISTS idx_training_plans_profile_id ON training_plans(profile_id);
CREATE INDEX IF NOT EXISTS idx_diagnostics_profile_id ON diagnostics(profile_id);

-- Composite indexes on sessions for profile + time and mode + time lookups.
CREATE INDEX IF NOT EXISTS idx_sessions_profile_started ON sessions(profile_id, started_at);
CREATE INDEX IF NOT EXISTS idx_sessions_mode_started ON sessions(mode, started_at);
