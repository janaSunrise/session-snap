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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            check_accessibility_permission,
            request_accessibility_permission,
            open_accessibility_settings,
            get_all_windows,
            get_displays,
            move_window,
            resize_window,
            focus_window,
            capture_session,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
