use tauri_plugin_sql::{Migration, MigrationKind};

#[cfg(test)]
mod migration_test;

/// Stage 1 SQLite migrations. Kept as a separate function so it can be unit
/// tested (registration, version, kind, SQL content).
pub fn migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "create_initial_tables",
        sql: include_str!("../migrations/001_initial.sql"),
        kind: MigrationKind::Up,
    }]
}

pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:valo_sens_lab.db", migrations())
                .build(),
        )
        .setup(|_app| {
            // Foreign keys and WAL mode are enforced by the migration pragmas
            // (PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;) at the top
            // of migrations/001_initial.sql.
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
