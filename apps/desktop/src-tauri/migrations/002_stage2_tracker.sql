-- Stage 2 local tracker tables (optional online tracker; mock data until Riot approval).
-- Adds synced_matches, match_player_stats, cached_content, sync_state, local_metric_snapshots.
-- Never edit 001_initial.sql; keep mock vs official sources strictly separated.

CREATE TABLE IF NOT EXISTS synced_matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    match_id TEXT NOT NULL,
    source TEXT NOT NULL CHECK(source IN ('mock', 'riot_official')),
    is_mock INTEGER NOT NULL DEFAULT 1 CHECK(is_mock IN (0, 1)),
    queue TEXT,
    map_name TEXT,
    started_at TEXT NOT NULL,
    duration_ms INTEGER,
    completed INTEGER NOT NULL DEFAULT 1 CHECK(completed IN (0, 1)),
    result TEXT CHECK(result IN ('win', 'loss', 'draw') OR result IS NULL),
    rounds_won INTEGER,
    rounds_lost INTEGER,
    raw_json TEXT,
    synced_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    CHECK((source = 'mock' AND is_mock = 1) OR (source = 'riot_official' AND is_mock = 0)),
    UNIQUE(profile_id, source, match_id)
);

CREATE TABLE IF NOT EXISTS match_player_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    synced_match_id INTEGER NOT NULL REFERENCES synced_matches(id) ON DELETE CASCADE,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    match_id TEXT NOT NULL,
    source TEXT NOT NULL CHECK(source IN ('mock', 'riot_official')),
    is_mock INTEGER NOT NULL DEFAULT 1 CHECK(is_mock IN (0, 1)),
    agent TEXT,
    kills INTEGER,
    deaths INTEGER,
    assists INTEGER,
    headshots INTEGER,
    total_hits INTEGER,
    damage_dealt INTEGER,
    score INTEGER,
    rank_tier TEXT,
    rank_rr INTEGER,
    stats_json TEXT,
    CHECK((source = 'mock' AND is_mock = 1) OR (source = 'riot_official' AND is_mock = 0)),
    UNIQUE(synced_match_id, profile_id)
);

CREATE TABLE IF NOT EXISTS cached_content (
    cache_key TEXT PRIMARY KEY,
    source TEXT NOT NULL CHECK(source IN ('mock', 'riot_official')),
    is_mock INTEGER NOT NULL DEFAULT 1 CHECK(is_mock IN (0, 1)),
    payload_json TEXT NOT NULL,
    fetched_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    expires_at TEXT,
    CHECK((source = 'mock' AND is_mock = 1) OR (source = 'riot_official' AND is_mock = 0))
);

CREATE TABLE IF NOT EXISTS sync_state (
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    source TEXT NOT NULL CHECK(source IN ('mock', 'riot_official')),
    is_mock INTEGER NOT NULL DEFAULT 1 CHECK(is_mock IN (0, 1)),
    status TEXT NOT NULL CHECK(status IN (
        'Connected',
        'Syncing',
        'Up to date',
        'Rate limited',
        'Auth expired',
        'Disconnected',
        'Unavailable'
    )),
    last_sync_at TEXT,
    last_match_id TEXT,
    cursor_json TEXT,
    error_message TEXT,
    retry_after_at TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    CHECK((source = 'mock' AND is_mock = 1) OR (source = 'riot_official' AND is_mock = 0)),
    PRIMARY KEY (profile_id, source)
);

CREATE TABLE IF NOT EXISTS local_metric_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    source TEXT NOT NULL CHECK(source IN ('mock', 'riot_official')),
    is_mock INTEGER NOT NULL DEFAULT 1 CHECK(is_mock IN (0, 1)),
    snapshot_date TEXT NOT NULL,
    metric_id TEXT NOT NULL,
    availability_state TEXT NOT NULL CHECK(availability_state IN (
        'AVAILABLE',
        'DERIVED',
        'PARTIAL',
        'UNAVAILABLE',
        'NOT_AUTHORIZED',
        'NOT_YET_SYNCED'
    )),
    value REAL,
    sample_size INTEGER NOT NULL DEFAULT 0,
    unit TEXT,
    version TEXT NOT NULL,
    meta_json TEXT,
    CHECK((source = 'mock' AND is_mock = 1) OR (source = 'riot_official' AND is_mock = 0))
);

CREATE INDEX IF NOT EXISTS idx_synced_matches_profile_id ON synced_matches(profile_id);
CREATE INDEX IF NOT EXISTS idx_synced_matches_profile_started ON synced_matches(profile_id, started_at);
CREATE INDEX IF NOT EXISTS idx_synced_matches_map_name ON synced_matches(map_name);
CREATE INDEX IF NOT EXISTS idx_match_player_stats_synced_match_id ON match_player_stats(synced_match_id);
CREATE INDEX IF NOT EXISTS idx_match_player_stats_profile_id ON match_player_stats(profile_id);
CREATE INDEX IF NOT EXISTS idx_match_player_stats_agent ON match_player_stats(agent);
CREATE INDEX IF NOT EXISTS idx_sync_state_profile_id ON sync_state(profile_id);
CREATE INDEX IF NOT EXISTS idx_local_metric_snapshots_profile_id ON local_metric_snapshots(profile_id);
CREATE INDEX IF NOT EXISTS idx_local_metric_snapshots_metric_date ON local_metric_snapshots(profile_id, metric_id, snapshot_date);
