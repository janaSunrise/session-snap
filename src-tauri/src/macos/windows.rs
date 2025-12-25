use core_foundation::array::CFArray;
use core_foundation::base::{CFRelease, CFType, TCFType};
use core_foundation::boolean::CFBoolean;
use core_foundation::string::CFString;
use core_graphics::display::{CGDisplay, CGPoint, CGSize};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::ffi::c_void;
use std::ptr;

use super::error::WindowError;

#[repr(C)]
struct __AXUIElement(c_void);
type AXUIElementRef = *mut __AXUIElement;

#[repr(C)]
struct __AXValue(c_void);
type AXValueRef = *mut __AXValue;

type AXError = i32;
const AX_ERROR_SUCCESS: AXError = 0;

#[repr(i32)]
enum AXValueType {
    CGPoint = 1,
    CGSize = 2,
}

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn AXUIElementCreateApplication(pid: i32) -> AXUIElementRef;
    fn AXUIElementCopyAttributeValue(
        element: AXUIElementRef,
        attribute: core_foundation::string::CFStringRef,
        value: *mut core_foundation::base::CFTypeRef,
    ) -> AXError;
    fn AXUIElementSetAttributeValue(
        element: AXUIElementRef,
        attribute: core_foundation::string::CFStringRef,
        value: core_foundation::base::CFTypeRef,
    ) -> AXError;
    fn AXUIElementCopyAttributeValues(
        element: AXUIElementRef,
        attribute: core_foundation::string::CFStringRef,
        index: u64,
        max_values: u64,
        values: *mut core_foundation::array::CFArrayRef,
    ) -> AXError;
    fn AXUIElementPerformAction(
        element: AXUIElementRef,
        action: core_foundation::string::CFStringRef,
    ) -> AXError;
    fn AXValueCreate(value_type: AXValueType, value: *const c_void) -> AXValueRef;
    fn AXValueGetValue(value: AXValueRef, value_type: AXValueType, value_out: *mut c_void) -> bool;
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowBounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppInfo {
    pub bundle_id: String,
    pub name: String,
    pub path: String,
    pub pid: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowInfo {
    pub id: String,
    pub app: AppInfo,
    pub title: String,
    pub bounds: WindowBounds,
    pub is_minimized: bool,
    pub is_fullscreen: bool,
    pub display_id: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DisplayInfo {
    pub id: u32,
    pub name: String,
    pub bounds: WindowBounds,
    pub scale_factor: f64,
    pub is_primary: bool,
}

struct AppElement {
    ptr: AXUIElementRef,
}

impl AppElement {
    fn new(pid: i32) -> Option<Self> {
        // SAFETY: AXUIElementCreateApplication is a macOS FFI call that creates an
        // accessibility element for the given process ID. Returns NULL if the PID
        // is invalid or the app doesn't exist. The pointer is managed by AppElement
        // and released in Drop.
        let ptr = unsafe { AXUIElementCreateApplication(pid) };
        if ptr.is_null() {
            None
        } else {
            Some(Self { ptr })
        }
    }

    fn get_windows(&self) -> Option<CFArray<CFType>> {
        // SAFETY: This function makes FFI calls to the macOS Accessibility API:
        // - self.ptr is guaranteed valid (created in new() and checked for null)
        // - attr is a valid CFString created by core-foundation library
        // - windows_ref is a valid mutable pointer that will be set by the FFI call
        // - CFArray::wrap_under_create_rule takes ownership of the returned array
        unsafe {
            let attr = CFString::new("AXWindows");
            let mut windows_ref: core_foundation::array::CFArrayRef = ptr::null();

            let result = AXUIElementCopyAttributeValues(
                self.ptr,
                attr.as_concrete_TypeRef(),
                0,
                100,
                &mut windows_ref,
            );

            if result != AX_ERROR_SUCCESS || windows_ref.is_null() {
                return None;
            }

            Some(CFArray::wrap_under_create_rule(windows_ref))
        }
    }
}

impl Drop for AppElement {
    fn drop(&mut self) {
        // SAFETY: CFRelease is called on self.ptr which was created by
        // AXUIElementCreateApplication. This follows the Core Foundation
        // memory management rules - we own this reference and must release it.
        unsafe { CFRelease(self.ptr as *const c_void) }
    }
}

pub fn get_displays() -> Vec<DisplayInfo> {
    CGDisplay::active_displays()
        .unwrap_or_default()
        .iter()
        .map(|&id| {
            let display = CGDisplay::new(id);
            let bounds = display.bounds();
            DisplayInfo {
                id,
                name: format!("Display {}", id),
                bounds: WindowBounds {
                    x: bounds.origin.x,
                    y: bounds.origin.y,
                    width: bounds.size.width,
                    height: bounds.size.height,
                },
                scale_factor: 1.0,
                is_primary: display.is_main(),
            }
        })
        .collect()
}

pub fn get_all_windows() -> Result<Vec<WindowInfo>, String> {
    use objc2_app_kit::{NSApplicationActivationPolicy, NSWorkspace};

    let mut windows = Vec::new();
    let workspace = NSWorkspace::sharedWorkspace();

    for app in workspace.runningApplications().iter() {
        let pid = app.processIdentifier();
        if pid <= 0 || app.activationPolicy() != NSApplicationActivationPolicy::Regular {
            continue;
        }

        let app_info = AppInfo {
            bundle_id: app.bundleIdentifier().map(|s| s.to_string()).unwrap_or_default(),
            name: app.localizedName().map(|s| s.to_string()).unwrap_or_default(),
            path: app
                .bundleURL()
                .and_then(|u| u.path().map(|p| p.to_string()))
                .unwrap_or_default(),
            pid,
        };

        if let Some(app_windows) = get_windows_for_app(pid, &app_info) {
            windows.extend(app_windows);
        }
    }

    Ok(windows)
}

fn get_windows_for_app(pid: i32, app_info: &AppInfo) -> Option<Vec<WindowInfo>> {
    let app = AppElement::new(pid)?;
    let windows_array = app.get_windows()?;

    let windows = (0..windows_array.len())
        .filter_map(|i| {
            let window_ref = windows_array.get(i)?;
            let window_element = window_ref.as_CFTypeRef() as AXUIElementRef;
            get_window_info(window_element, app_info, i as usize)
        })
        .collect();

    Some(windows)
}

fn get_window_info(window: AXUIElementRef, app_info: &AppInfo, index: usize) -> Option<WindowInfo> {
    unsafe {
        let position = get_position(window)?;
        let size = get_size(window)?;

        Some(WindowInfo {
            id: format!("{}-{}", app_info.pid, index),
            app: app_info.clone(),
            title: get_string_attr(window, "AXTitle").unwrap_or_default(),
            bounds: WindowBounds {
                x: position.0,
                y: position.1,
                width: size.0,
                height: size.1,
            },
            is_minimized: get_bool_attr(window, "AXMinimized").unwrap_or(false),
            is_fullscreen: get_bool_attr(window, "AXFullScreen").unwrap_or(false),
            display_id: get_display_for_point(position.0, position.1),
        })
    }
}

/// SAFETY: Caller must ensure `element` is a valid AXUIElementRef.
/// This function uses FFI to query a string attribute from the Accessibility API.
unsafe fn get_string_attr(element: AXUIElementRef, attr_name: &str) -> Option<String> {
    let attr = CFString::new(attr_name);
    let mut value: core_foundation::base::CFTypeRef = ptr::null();

    if AXUIElementCopyAttributeValue(element, attr.as_concrete_TypeRef(), &mut value)
        != AX_ERROR_SUCCESS
        || value.is_null()
    {
        return None;
    }

    // SAFETY: The value returned from AXUIElementCopyAttributeValue is owned by us.
    // wrap_under_create_rule takes ownership and will release it when dropped.
    let cf_string = CFString::wrap_under_create_rule(value as core_foundation::string::CFStringRef);
    Some(cf_string.to_string())
}

/// SAFETY: Caller must ensure `element` is a valid AXUIElementRef.
/// This function uses FFI to query a boolean attribute from the Accessibility API.
unsafe fn get_bool_attr(element: AXUIElementRef, attr_name: &str) -> Option<bool> {
    let attr = CFString::new(attr_name);
    let mut value: core_foundation::base::CFTypeRef = ptr::null();

    if AXUIElementCopyAttributeValue(element, attr.as_concrete_TypeRef(), &mut value)
        != AX_ERROR_SUCCESS
        || value.is_null()
    {
        return None;
    }

    // SAFETY: The value is owned by us from AXUIElementCopyAttributeValue.
    // wrap_under_create_rule takes ownership and handles cleanup.
    let cf_bool = CFBoolean::wrap_under_create_rule(value as core_foundation::boolean::CFBooleanRef);
    Some(cf_bool == CFBoolean::true_value())
}

unsafe fn get_position(element: AXUIElementRef) -> Option<(f64, f64)> {
    let attr = CFString::new("AXPosition");
    let mut value: core_foundation::base::CFTypeRef = ptr::null();

    if AXUIElementCopyAttributeValue(element, attr.as_concrete_TypeRef(), &mut value)
        != AX_ERROR_SUCCESS
        || value.is_null()
    {
        return None;
    }

    let mut point = CGPoint::new(0.0, 0.0);
    let success = AXValueGetValue(
        value as AXValueRef,
        AXValueType::CGPoint,
        &mut point as *mut _ as *mut c_void,
    );
    CFRelease(value);

    success.then_some((point.x, point.y))
}

unsafe fn get_size(element: AXUIElementRef) -> Option<(f64, f64)> {
    let attr = CFString::new("AXSize");
    let mut value: core_foundation::base::CFTypeRef = ptr::null();

    if AXUIElementCopyAttributeValue(element, attr.as_concrete_TypeRef(), &mut value)
        != AX_ERROR_SUCCESS
        || value.is_null()
    {
        return None;
    }

    let mut size = CGSize::new(0.0, 0.0);
    let success = AXValueGetValue(
        value as AXValueRef,
        AXValueType::CGSize,
        &mut size as *mut _ as *mut c_void,
    );
    CFRelease(value);

    success.then_some((size.width, size.height))
}

fn get_display_for_point(x: f64, y: f64) -> u32 {
    CGDisplay::active_displays()
        .unwrap_or_default()
        .into_iter()
        .find(|&id| {
            let bounds = CGDisplay::new(id).bounds();
            x >= bounds.origin.x
                && x < bounds.origin.x + bounds.size.width
                && y >= bounds.origin.y
                && y < bounds.origin.y + bounds.size.height
        })
        .unwrap_or_else(|| CGDisplay::main().id)
}

fn with_window<F, T>(pid: i32, window_index: usize, f: F) -> Result<T, String>
where
    F: FnOnce(AXUIElementRef) -> Result<T, String>,
{
    let app = AppElement::new(pid).ok_or("Failed to get application element")?;
    let windows = app.get_windows().ok_or("Failed to get windows")?;

    let windows_count = windows.len() as usize;
    if window_index >= windows_count {
        return Err(WindowError::WindowIndexOutOfBounds(window_index, windows_count).into());
    }

    let window = windows
        .get(window_index as isize)
        .ok_or_else(|| WindowError::WindowIndexOutOfBounds(window_index, windows_count))?;
    f(window.as_CFTypeRef() as AXUIElementRef)
}

pub fn move_window(pid: i32, window_index: usize, x: f64, y: f64) -> Result<(), String> {
    with_window(pid, window_index, |window| unsafe {
        let point = CGPoint::new(x, y);
        let value = AXValueCreate(AXValueType::CGPoint, &point as *const _ as *const c_void);
        let attr = CFString::new("AXPosition");

        let result = AXUIElementSetAttributeValue(
            window,
            attr.as_concrete_TypeRef(),
            value as core_foundation::base::CFTypeRef,
        );

        CFRelease(value as *const c_void);

        if result != AX_ERROR_SUCCESS {
            Err(WindowError::FailedToSetPosition(result).into())
        } else {
            Ok(())
        }
    })
}

pub fn resize_window(pid: i32, window_index: usize, width: f64, height: f64) -> Result<(), String> {
    with_window(pid, window_index, |window| unsafe {
        let size = CGSize::new(width, height);
        let value = AXValueCreate(AXValueType::CGSize, &size as *const _ as *const c_void);
        let attr = CFString::new("AXSize");

        let result = AXUIElementSetAttributeValue(
            window,
            attr.as_concrete_TypeRef(),
            value as core_foundation::base::CFTypeRef,
        );

        CFRelease(value as *const c_void);

        if result != AX_ERROR_SUCCESS {
            Err(WindowError::FailedToSetSize(result).into())
        } else {
            Ok(())
        }
    })
}

#[allow(deprecated)]
pub fn focus_window(pid: i32, window_index: usize) -> Result<(), String> {
    with_window(pid, window_index, |window| unsafe {
        let action = CFString::new("AXRaise");
        let result = AXUIElementPerformAction(window, action.as_concrete_TypeRef());

        if result != AX_ERROR_SUCCESS {
            return Err(format!("Failed to raise window: error {}", result));
        }

        use objc2_app_kit::{NSApplicationActivationOptions, NSWorkspace};
        let workspace = NSWorkspace::sharedWorkspace();

        for app in workspace.runningApplications().iter() {
            if app.processIdentifier() == pid {
                app.activateWithOptions(NSApplicationActivationOptions::ActivateIgnoringOtherApps);
                break;
            }
        }

        Ok(())
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowToRestore {
    pub bundle_id: String,
    pub bounds: WindowBounds,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RestoreResult {
    pub restored: usize,
    pub missing_apps: Vec<String>,
}

/// Restores window positions and sizes from a saved session
///
/// Returns the number of successfully restored windows and a list of
/// missing applications (not currently running)
pub fn restore_windows(windows: Vec<WindowToRestore>) -> Result<RestoreResult, String> {
    use objc2_app_kit::NSWorkspace;

    let workspace = NSWorkspace::sharedWorkspace();
    let running_apps = get_running_apps(&workspace);
    let windows_by_app = group_windows_by_app(&windows);

    let mut restored = 0;
    let mut missing_apps = Vec::new();

    for (bundle_id, target_bounds) in windows_by_app {
        if let Some(&pid) = running_apps.get(&bundle_id) {
            restored += restore_app_windows(pid, &target_bounds);
        } else if !missing_apps.contains(&bundle_id) {
            missing_apps.push(bundle_id);
        }
    }

    Ok(RestoreResult {
        restored,
        missing_apps,
    })
}

/// Launches an application by its bundle identifier
pub fn launch_app(bundle_id: &str) -> Result<(), String> {
    use objc2_app_kit::NSWorkspace;
    use objc2_foundation::NSString;

    let workspace = NSWorkspace::sharedWorkspace();
    let bundle_id_str = NSString::from_str(bundle_id);

    let app_url = workspace
        .URLForApplicationWithBundleIdentifier(&bundle_id_str)
        .ok_or_else(|| format!("App not found: {}", bundle_id))?;

    if workspace.openURL(&app_url) {
        Ok(())
    } else {
        Err(format!("Failed to launch: {}", bundle_id))
    }
}

/// Returns a list of bundle IDs for all currently running regular applications
pub fn get_running_app_bundle_ids() -> Vec<String> {
    use objc2_app_kit::{NSApplicationActivationPolicy, NSWorkspace};

    let workspace = NSWorkspace::sharedWorkspace();
    let mut bundle_ids = Vec::new();

    for app in workspace.runningApplications().iter() {
        if app.processIdentifier() <= 0
            || app.activationPolicy() != NSApplicationActivationPolicy::Regular
        {
            continue;
        }
        if let Some(bundle_id) = app.bundleIdentifier() {
            bundle_ids.push(bundle_id.to_string());
        }
    }

    bundle_ids
}

fn get_running_apps(workspace: &objc2_app_kit::NSWorkspace) -> HashMap<String, i32> {
    use objc2_app_kit::NSApplicationActivationPolicy;

    let mut running_apps = HashMap::new();

    for app in workspace.runningApplications().iter() {
        let pid = app.processIdentifier();
        if pid <= 0 || app.activationPolicy() != NSApplicationActivationPolicy::Regular {
            continue;
        }
        if let Some(bundle_id) = app.bundleIdentifier() {
            running_apps.insert(bundle_id.to_string(), pid);
        }
    }

    running_apps
}

fn group_windows_by_app(windows: &[WindowToRestore]) -> HashMap<String, Vec<WindowBounds>> {
    let mut windows_by_app: HashMap<String, Vec<WindowBounds>> = HashMap::new();

    for window in windows {
        windows_by_app
            .entry(window.bundle_id.clone())
            .or_default()
            .push(window.bounds.clone());
    }

    windows_by_app
}

fn restore_app_windows(pid: i32, target_bounds: &[WindowBounds]) -> usize {
    let mut restored = 0;

    if let Some(app) = AppElement::new(pid) {
        if let Some(app_windows) = app.get_windows() {
            for (i, bounds) in target_bounds.iter().enumerate() {
                if i < app_windows.len() as usize {
                    if let Some(window) = app_windows.get(i as isize) {
                        let window_ref = window.as_CFTypeRef() as AXUIElementRef;
                        if set_window_bounds(window_ref, bounds).is_ok() {
                            restored += 1;
                        }
                    }
                }
            }
        }
    }

    restored
}

fn set_window_bounds(window: AXUIElementRef, bounds: &WindowBounds) -> Result<(), String> {
    unsafe {
        let point = CGPoint::new(bounds.x, bounds.y);
        let point_value = AXValueCreate(AXValueType::CGPoint, &point as *const _ as *const c_void);
        let pos_attr = CFString::new("AXPosition");
        let pos_result = AXUIElementSetAttributeValue(window, pos_attr.as_concrete_TypeRef(), point_value as _);
        CFRelease(point_value as *const c_void);

        if pos_result != AX_ERROR_SUCCESS {
            return Err(format!("Failed to set position (error code: {})", pos_result));
        }

        let size = CGSize::new(bounds.width, bounds.height);
        let size_value = AXValueCreate(AXValueType::CGSize, &size as *const _ as *const c_void);
        let size_attr = CFString::new("AXSize");
        let size_result = AXUIElementSetAttributeValue(window, size_attr.as_concrete_TypeRef(), size_value as _);
        CFRelease(size_value as *const c_void);

        if size_result != AX_ERROR_SUCCESS {
            return Err(format!("Failed to set size (error code: {})", size_result));
        }
    }
    Ok(())
}

/// Close all apps that are NOT in the provided list of bundle IDs
/// Returns the list of apps that were terminated
pub fn close_apps_not_in_list(keep_bundle_ids: Vec<String>) -> Vec<String> {
    use objc2_app_kit::{NSApplicationActivationPolicy, NSWorkspace};
    use std::collections::HashSet;

    let keep_set: HashSet<String> = keep_bundle_ids.into_iter().collect();
    let workspace = NSWorkspace::sharedWorkspace();
    let mut closed_apps = Vec::new();

    // Get the bundle ID of our own app to never close ourselves
    let our_bundle_id = std::env::var("BUNDLE_IDENTIFIER")
        .unwrap_or_else(|_| "com.sunritjana.session-snap".to_string());

    for app in workspace.runningApplications().iter() {
        if app.processIdentifier() <= 0
            || app.activationPolicy() != NSApplicationActivationPolicy::Regular
        {
            continue;
        }

        if let Some(bundle_id) = app.bundleIdentifier() {
            let bundle_id_str = bundle_id.to_string();

            // Never close our own app or apps in the keep list
            if bundle_id_str == our_bundle_id || keep_set.contains(&bundle_id_str) {
                continue;
            }

            // Try to terminate the app gracefully
            if app.terminate() {
                closed_apps.push(bundle_id_str);
            }
        }
    }

    closed_apps
}

/// Preload apps by launching them (if not already running)
/// This helps with faster profile switching
pub fn preload_apps(bundle_ids: Vec<String>) -> Result<(), String> {
    use objc2_app_kit::NSWorkspace;
    use objc2_foundation::NSString;
    use std::collections::HashSet;

    let workspace = NSWorkspace::sharedWorkspace();
    let running: HashSet<String> = get_running_app_bundle_ids().into_iter().collect();

    for bundle_id in bundle_ids {
        if running.contains(&bundle_id) {
            continue; // Already running
        }

        // Launch the app in background (hidden)
        let bundle_id_str = NSString::from_str(&bundle_id);
        if let Some(app_url) = workspace.URLForApplicationWithBundleIdentifier(&bundle_id_str) {
            // Just open the URL - app will launch
            let _ = workspace.openURL(&app_url);
        }
    }

    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SwitchResult {
    pub restored_windows: usize,
    pub launched_apps: Vec<String>,
    pub closed_apps: Vec<String>,
    pub duration_ms: u64,
}

/// Switch to a profile by restoring windows with various options
pub fn switch_to_profile(
    windows: Vec<WindowToRestore>,
    close_unmatched: bool,
    launch_missing: bool,
) -> Result<SwitchResult, String> {
    use std::time::Instant;

    let start = Instant::now();

    // Get unique bundle IDs from the profile
    let profile_bundle_ids: Vec<String> = windows
        .iter()
        .map(|w| w.bundle_id.clone())
        .collect::<std::collections::HashSet<_>>()
        .into_iter()
        .collect();

    // Close unmatched apps if requested
    let closed_apps = if close_unmatched {
        close_apps_not_in_list(profile_bundle_ids.clone())
    } else {
        vec![]
    };

    // Launch missing apps if requested
    let mut launched_apps = Vec::new();
    if launch_missing {
        let running = get_running_app_bundle_ids();
        let running_set: std::collections::HashSet<_> = running.into_iter().collect();

        for bundle_id in &profile_bundle_ids {
            if !running_set.contains(bundle_id) {
                if launch_app(bundle_id).is_ok() {
                    launched_apps.push(bundle_id.clone());
                }
            }
        }

        // Give apps a moment to launch
        if !launched_apps.is_empty() {
            std::thread::sleep(std::time::Duration::from_millis(500));
        }
    }

    // Restore window positions
    let restore_result = restore_windows(windows)?;

    let duration_ms = start.elapsed().as_millis() as u64;

    Ok(SwitchResult {
        restored_windows: restore_result.restored,
        launched_apps,
        closed_apps,
        duration_ms,
    })
}
