use crate::migrations;
use serde_json::Value;
use std::fs;

#[test]
fn migration_registration_is_valid() {
    let migrations = migrations();
    assert!(!migrations.is_empty(), "migrations list must be non-empty");

    let m = &migrations[0];
    assert_eq!(m.version, 1, "initial migration must be version 1");
    assert!(
        matches!(m.kind, tauri_plugin_sql::MigrationKind::Up),
        "initial migration must be MigrationKind::Up"
    );

    let sql = m.sql;

    // Connection pragmas required by Section 12.1.
    assert!(sql.contains("PRAGMA foreign_keys = ON;"));
    assert!(sql.contains("PRAGMA journal_mode = WAL;"));

    // All 12 Stage 1 tables (Section 12.2).
    for table in [
        "app_settings",
        "profiles",
        "calibrations",
        "sessions",
        "trials",
        "session_results",
        "sens_runs",
        "sens_blocks",
        "sens_analysis",
        "personal_bests",
        "training_plans",
        "diagnostics",
    ] {
        assert!(
            sql.contains(&format!("CREATE TABLE IF NOT EXISTS {table}")),
            "missing table {table}"
        );
    }

    // Indexes on every FK plus the composite session indexes.
    for index in [
        "idx_calibrations_profile_id",
        "idx_sessions_profile_id",
        "idx_sessions_profile_started",
        "idx_sessions_mode_started",
        "idx_trials_session_id",
        "idx_sens_runs_profile_id",
        "idx_sens_blocks_run_id",
        "idx_sens_blocks_session_id",
        "idx_personal_bests_profile_id",
        "idx_personal_bests_session_id",
        "idx_training_plans_profile_id",
        "idx_diagnostics_profile_id",
    ] {
        assert!(sql.contains(index), "missing index {index}");
    }

    // CHECK constraints on the enums defined in Section 12.2.
    assert!(
        sql.contains("CHECK(kind IN ('training', 'sens_block', 'diagnostic'))"),
        "missing sessions.kind CHECK"
    );
    assert!(
        sql.contains("CHECK(outcome IN ('hit', 'miss', 'timeout', 'invalid'))"),
        "missing trials.outcome CHECK"
    );

    // eDPI is always computed, never a typed column (Section 1.1).
    assert!(!sql.contains("edpi"), "eDPI must not be a typed column");

    // Stage 2 migration (version 2): optional tracker tables.
    assert!(
        migrations.len() >= 2,
        "stage 2 migration must be registered"
    );
    let m2 = &migrations[1];
    assert_eq!(m2.version, 2, "tracker migration must be version 2");
    assert!(
        matches!(m2.kind, tauri_plugin_sql::MigrationKind::Up),
        "tracker migration must be MigrationKind::Up"
    );
    let sql2 = m2.sql;
    for table in [
        "synced_matches",
        "match_player_stats",
        "cached_content",
        "sync_state",
        "local_metric_snapshots",
    ] {
        assert!(
            sql2.contains(&format!("CREATE TABLE IF NOT EXISTS {table}")),
            "missing Stage 2 table {table}"
        );
    }
    for index in [
        "idx_synced_matches_profile_id",
        "idx_synced_matches_profile_started",
        "idx_synced_matches_map_name",
        "idx_match_player_stats_synced_match_id",
        "idx_match_player_stats_profile_id",
        "idx_match_player_stats_agent",
        "idx_sync_state_profile_id",
        "idx_local_metric_snapshots_profile_id",
        "idx_local_metric_snapshots_metric_date",
    ] {
        assert!(sql2.contains(index), "missing Stage 2 index {index}");
    }
    assert!(
        sql2.contains("UNIQUE(profile_id, source, match_id)"),
        "missing idempotent match uniqueness constraint"
    );
    assert!(
        sql2.contains("UNIQUE(synced_match_id, profile_id)"),
        "missing idempotent match stats uniqueness constraint"
    );
    assert!(
        sql2.contains(
            "(source = 'mock' AND is_mock = 1) OR (source = 'riot_official' AND is_mock = 0)"
        ),
        "missing mock/official consistency CHECK constraint"
    );
}

#[test]
fn capability_config_sanity() {
    let cap = fs::read_to_string("capabilities/default.json")
        .expect("capabilities/default.json must exist");
    let cap_value: Value =
        serde_json::from_str(&cap).expect("capabilities/default.json must be valid JSON");

    let permissions = cap_value
        .get("permissions")
        .and_then(Value::as_array)
        .expect("permissions must be an array");
    let perms: Vec<String> = permissions
        .iter()
        .filter_map(|p| p.as_str().map(|s| s.to_string()))
        .collect();

    // Deny-by-default: no shell / http wildcards or broad permissions.
    for p in &perms {
        assert!(
            !p.starts_with("shell:") && !p.starts_with("http:"),
            "unsafe permission not allowed: {p}"
        );
        assert!(!p.ends_with(":*"), "wildcard permission not allowed: {p}");
    }

    // SQL permissions are the only plugin permissions required in Stage 1.
    assert!(
        perms.iter().any(|p| p.starts_with("sql:")),
        "at least one sql permission required"
    );

    let conf = fs::read_to_string("tauri.conf.json").expect("tauri.conf.json must exist");
    let conf_value: Value =
        serde_json::from_str(&conf).expect("tauri.conf.json must be valid JSON");

    let csp = conf_value
        .get("app")
        .and_then(|a| a.get("security"))
        .and_then(|s| s.get("csp"))
        .and_then(Value::as_str)
        .expect("tauri.conf.json app.security.csp must be set");
    assert!(
        csp.contains("connect-src 'none'"),
        "CSP must keep connect-src 'none' in Stage 1"
    );
}
