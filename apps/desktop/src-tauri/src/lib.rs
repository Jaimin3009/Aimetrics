use tauri::Manager;
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_sql::{Migration, MigrationKind};

#[cfg(test)]
mod migration_test;

/// SQLite migrations (Stage 1 initial + Stage 2 optional tracker).
/// Kept as a separate function so it can be unit tested.
pub fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "create_initial_tables",
            sql: include_str!("../migrations/001_initial.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "create_stage2_tracker_tables",
            sql: include_str!("../migrations/002_stage2_tracker.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

pub fn run() {
    let mut builder = tauri::Builder::default();

    // Register single-instance FIRST so Windows deep-link callbacks route to the
    // already-running window instead of spawning a duplicate process.
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }));
    }

    builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:valo_sens_lab.db", migrations())
                .build(),
        )
        .setup(|app| {
            // Register fpsapp:// scheme during development on Windows/Linux so OAuth
            // redirects return to the running app without requiring an installer first.
            #[cfg(all(desktop, debug_assertions))]
            {
                let _ = app.deep_link().register_all();
            }
            let _ = app;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
