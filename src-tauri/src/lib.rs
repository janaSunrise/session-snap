#[cfg(target_os = "macos")]
mod macos;

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct PermissionStatus {
    pub is_granted: bool,
    pub can_request: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CapturedSession {
    pub windows: Vec<macos::windows::WindowInfo>,
    pub displays: Vec<macos::windows::DisplayInfo>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CapturedProfile {
    pub windows: Vec<macos::windows::WindowInfo>,
    pub displays: Vec<macos::windows::DisplayInfo>,
    pub spaces: Vec<SpaceInfo>,
    pub current_space_index: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SpaceInfo {
    pub id: u64,
    pub index: u32,
    pub display_id: u32,
    pub is_current: bool,
}

#[tauri::command]
fn check_accessibility_permission() -> PermissionStatus {
    #[cfg(target_os = "macos")]
    {
        PermissionStatus {
            is_granted: macos::accessibility::is_accessibility_enabled(),
            can_request: true,
        }
    }
    #[cfg(not(target_os = "macos"))]
    {
        PermissionStatus {
            is_granted: true,
            can_request: false,
        }
    }
}

#[tauri::command]
fn request_accessibility_permission() -> bool {
    #[cfg(target_os = "macos")]
    {
        macos::accessibility::request_accessibility_permission()
    }
    #[cfg(not(target_os = "macos"))]
    {
        true
    }
}

#[tauri::command]
fn open_accessibility_settings() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        macos::accessibility::open_accessibility_preferences()
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(())
    }
}

#[tauri::command]
fn get_all_windows() -> Result<Vec<macos::windows::WindowInfo>, String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::get_all_windows()
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(vec![])
    }
}

#[tauri::command]
fn get_displays() -> Vec<macos::windows::DisplayInfo> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::get_displays()
    }
    #[cfg(not(target_os = "macos"))]
    {
        vec![]
    }
}

#[tauri::command]
fn move_window(pid: i32, window_index: usize, x: f64, y: f64) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::move_window(pid, window_index, x, y)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("Not supported on this platform".to_string())
    }
}

#[tauri::command]
fn resize_window(pid: i32, window_index: usize, width: f64, height: f64) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::resize_window(pid, window_index, width, height)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("Not supported on this platform".to_string())
    }
}

#[tauri::command]
fn focus_window(pid: i32, window_index: usize) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::focus_window(pid, window_index)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("Not supported on this platform".to_string())
    }
}

#[tauri::command]
fn capture_session() -> Result<CapturedSession, String> {
    #[cfg(target_os = "macos")]
    {
        let windows = macos::windows::get_all_windows()?;
        let displays = macos::windows::get_displays();
        Ok(CapturedSession { windows, displays })
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(CapturedSession {
            windows: vec![],
            displays: vec![],
        })
    }
}

#[tauri::command]
fn restore_session(
    windows: Vec<macos::windows::WindowToRestore>,
) -> Result<macos::windows::RestoreResult, String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::restore_windows(windows)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(macos::windows::RestoreResult {
            restored: 0,
            missing_apps: vec![],
        })
    }
}

#[tauri::command]
fn launch_app(bundle_id: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::launch_app(&bundle_id)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("Not supported on this platform".to_string())
    }
}

#[tauri::command]
fn get_running_app_bundle_ids() -> Vec<String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::get_running_app_bundle_ids()
    }
    #[cfg(not(target_os = "macos"))]
    {
        vec![]
    }
}

#[derive(Clone, serde::Serialize)]
struct HotkeyPayload {
    session_id: String,
}

#[tauri::command]
fn register_hotkey(app: tauri::AppHandle, id: String, shortcut: String) -> Result<(), String> {
    use tauri::Emitter;
    use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

    // Parse the shortcut string (e.g., "CmdOrCtrl+Shift+1")
    let shortcut_parsed = shortcut
        .parse::<Shortcut>()
        .map_err(|e| format!("Failed to parse shortcut: {}", e))?;

    let session_id = id.clone();
    app.global_shortcut()
        .on_shortcut(shortcut_parsed, move |app: &tauri::AppHandle, _shortcut, _event| {
            // Emit event to frontend with session ID
            app.emit("hotkey-triggered", HotkeyPayload {
                session_id: session_id.clone(),
            }).ok();
        })
        .map_err(|e| format!("Failed to register hotkey: {}", e))?;

    Ok(())
}

#[tauri::command]
fn unregister_hotkey(app: tauri::AppHandle, shortcut: String) -> Result<(), String> {
    use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

    let shortcut_parsed = shortcut
        .parse::<Shortcut>()
        .map_err(|e| format!("Failed to parse shortcut: {}", e))?;

    app.global_shortcut()
        .unregister(shortcut_parsed)
        .map_err(|e| format!("Failed to unregister hotkey: {}", e))?;

    Ok(())
}

#[tauri::command]
fn capture_profile() -> Result<CapturedProfile, String> {
    #[cfg(target_os = "macos")]
    {
        let windows = macos::windows::get_all_windows()?;
        let displays = macos::windows::get_displays();

        // Get space information
        let (spaces, current_space_index) = match macos::spaces::get_all_spaces() {
            Ok(space_list) => {
                let current_idx = space_list
                    .iter()
                    .find(|s| s.is_current)
                    .map(|s| s.index)
                    .unwrap_or(1);
                let spaces: Vec<SpaceInfo> = space_list
                    .into_iter()
                    .map(|s| SpaceInfo {
                        id: s.id,
                        index: s.index,
                        display_id: s.display_id,
                        is_current: s.is_current,
                    })
                    .collect();
                (spaces, current_idx)
            }
            Err(_) => (vec![], 1), // Fallback if spaces API fails
        };

        Ok(CapturedProfile {
            windows,
            displays,
            spaces,
            current_space_index,
        })
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(CapturedProfile {
            windows: vec![],
            displays: vec![],
            spaces: vec![],
            current_space_index: 1,
        })
    }
}

#[tauri::command]
fn switch_to_profile(
    windows: Vec<macos::windows::WindowToRestore>,
    close_unmatched: bool,
    launch_missing: bool,
) -> Result<macos::windows::SwitchResult, String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::switch_to_profile(windows, close_unmatched, launch_missing)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(macos::windows::SwitchResult {
            restored_windows: 0,
            launched_apps: vec![],
            closed_apps: vec![],
            duration_ms: 0,
        })
    }
}

#[tauri::command]
fn get_current_space() -> Result<SpaceInfo, String> {
    #[cfg(target_os = "macos")]
    {
        let space = macos::spaces::get_current_space()?;
        Ok(SpaceInfo {
            id: space.id,
            index: space.index,
            display_id: space.display_id,
            is_current: space.is_current,
        })
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(SpaceInfo {
            id: 1,
            index: 1,
            display_id: 0,
            is_current: true,
        })
    }
}

#[tauri::command]
fn get_all_spaces() -> Result<Vec<SpaceInfo>, String> {
    #[cfg(target_os = "macos")]
    {
        let spaces = macos::spaces::get_all_spaces()?;
        Ok(spaces
            .into_iter()
            .map(|s| SpaceInfo {
                id: s.id,
                index: s.index,
                display_id: s.display_id,
                is_current: s.is_current,
            })
            .collect())
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(vec![SpaceInfo {
            id: 1,
            index: 1,
            display_id: 0,
            is_current: true,
        }])
    }
}

#[tauri::command]
fn switch_to_space(index: u32) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        macos::spaces::switch_to_space(index)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(())
    }
}

#[tauri::command]
fn preload_profile_apps(bundle_ids: Vec<String>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::preload_apps(bundle_ids)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(())
    }
}

#[tauri::command]
fn close_other_apps(keep_bundle_ids: Vec<String>) -> Vec<String> {
    #[cfg(target_os = "macos")]
    {
        macos::windows::close_apps_not_in_list(keep_bundle_ids)
    }
    #[cfg(not(target_os = "macos"))]
    {
        vec![]
    }
}

#[tauri::command]
fn is_spaces_available() -> bool {
    #[cfg(target_os = "macos")]
    {
        macos::spaces::is_available()
    }
    #[cfg(not(target_os = "macos"))]
    {
        false
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            use tauri::menu::{MenuBuilder, MenuItemBuilder};
            use tauri::tray::TrayIconBuilder;

            // Build tray menu
            let show_item = MenuItemBuilder::with_id("show", "Show").build(app)?;
            let quit_item = MenuItemBuilder::with_id("quit", "Quit").build(app)?;

            let menu = MenuBuilder::new(app)
                .item(&show_item)
                .separator()
                .item(&quit_item)
                .build()?;

            // Build tray icon with menu
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| {
                    use tauri::Manager;
                    match event.id().as_ref() {
                        "show" => {
                            if let Some(window) = app.get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    use tauri::tray::TrayIconEvent;
                    use tauri::Manager;
                    if let TrayIconEvent::Click { button, .. } = event {
                        if button == tauri::tray::MouseButton::Left {
                            if let Some(window) = tray.app_handle().get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // Hide window instead of closing when user clicks close button
                window.hide().ok();
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![
            // Accessibility
            check_accessibility_permission,
            request_accessibility_permission,
            open_accessibility_settings,
            // Window operations
            get_all_windows,
            get_displays,
            move_window,
            resize_window,
            focus_window,
            // Session (legacy)
            capture_session,
            restore_session,
            // App operations
            launch_app,
            get_running_app_bundle_ids,
            // Hotkeys
            register_hotkey,
            unregister_hotkey,
            // Profile system (new)
            capture_profile,
            switch_to_profile,
            preload_profile_apps,
            close_other_apps,
            // Spaces (virtual desktops)
            get_current_space,
            get_all_spaces,
            switch_to_space,
            is_spaces_available,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
