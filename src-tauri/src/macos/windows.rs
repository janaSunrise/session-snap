use core_foundation::array::CFArray;
use core_foundation::base::{CFRelease, CFType, TCFType};
use core_foundation::boolean::CFBoolean;
use core_foundation::string::CFString;
use core_graphics::display::{CGDisplay, CGPoint, CGSize};
use serde::{Deserialize, Serialize};
use std::ffi::c_void;
use std::ptr;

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
        let ptr = unsafe { AXUIElementCreateApplication(pid) };
        if ptr.is_null() {
            None
        } else {
            Some(Self { ptr })
        }
    }

    fn get_windows(&self) -> Option<CFArray<CFType>> {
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

unsafe fn get_string_attr(element: AXUIElementRef, attr_name: &str) -> Option<String> {
    let attr = CFString::new(attr_name);
    let mut value: core_foundation::base::CFTypeRef = ptr::null();

    if AXUIElementCopyAttributeValue(element, attr.as_concrete_TypeRef(), &mut value)
        != AX_ERROR_SUCCESS
        || value.is_null()
    {
        return None;
    }

    let cf_string = CFString::wrap_under_create_rule(value as core_foundation::string::CFStringRef);
    Some(cf_string.to_string())
}

unsafe fn get_bool_attr(element: AXUIElementRef, attr_name: &str) -> Option<bool> {
    let attr = CFString::new(attr_name);
    let mut value: core_foundation::base::CFTypeRef = ptr::null();

    if AXUIElementCopyAttributeValue(element, attr.as_concrete_TypeRef(), &mut value)
        != AX_ERROR_SUCCESS
        || value.is_null()
    {
        return None;
    }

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

    if window_index >= windows.len() as usize {
        return Err("Window index out of bounds".to_string());
    }

    let window = windows.get(window_index as isize).unwrap();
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
            Err(format!("Failed to set position: error {}", result))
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
            Err(format!("Failed to set size: error {}", result))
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
