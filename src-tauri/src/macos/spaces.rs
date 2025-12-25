//! macOS Spaces (Virtual Desktops) API
//!
//! This module uses private CGS (CoreGraphics Services) APIs to interact with
//! macOS Spaces. These APIs are not publicly documented and may change between
//! macOS versions. A keyboard-based fallback is provided for compatibility.

use core_foundation::array::{CFArray, CFArrayRef};
use core_foundation::base::{CFType, TCFType};
use core_foundation::number::{CFNumber, CFNumberRef};
use core_graphics::event::{CGEvent, CGEventFlags, CGEventTapLocation, CGKeyCode};
use core_graphics::event_source::{CGEventSource, CGEventSourceStateID};
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

type CGSConnectionID = u32;

type CGSSpaceID = u64;

// Space type mask for CGSCopySpaces
const CGS_SPACE_USER: u32 = 1;

// Function pointer types for CGS private APIs
type CGSMainConnectionIDFn = unsafe extern "C" fn() -> CGSConnectionID;
type CGSGetActiveSpaceFn = unsafe extern "C" fn(CGSConnectionID) -> CGSSpaceID;
type CGSCopySpacesFn = unsafe extern "C" fn(CGSConnectionID, u32) -> CFArrayRef;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SpaceInfo {
    pub id: u64,
    pub index: u32, // 1-based index
    pub display_id: u32,
    pub is_current: bool,
}

struct CGSFunctions {
    main_connection_id: CGSMainConnectionIDFn,
    get_active_space: CGSGetActiveSpaceFn,
    copy_spaces: CGSCopySpacesFn,
}

static CGS_FUNCTIONS: OnceLock<Option<CGSFunctions>> = OnceLock::new();

fn load_cgs_functions() -> Option<&'static CGSFunctions> {
    CGS_FUNCTIONS
        .get_or_init(|| {
            // SAFETY: We're loading a system framework and checking for null pointers
            unsafe {
                let handle = libc::dlopen(
                    c"/System/Library/PrivateFrameworks/SkyLight.framework/SkyLight".as_ptr(),
                    libc::RTLD_LAZY,
                );

                if handle.is_null() {
                    return None;
                }

                let main_connection_id = libc::dlsym(handle, c"CGSMainConnectionID".as_ptr());
                let get_active_space = libc::dlsym(handle, c"CGSGetActiveSpace".as_ptr());
                let copy_spaces = libc::dlsym(handle, c"CGSCopySpaces".as_ptr());

                if main_connection_id.is_null()
                    || get_active_space.is_null()
                    || copy_spaces.is_null()
                {
                    libc::dlclose(handle);
                    return None;
                }

                Some(CGSFunctions {
                    main_connection_id: std::mem::transmute(main_connection_id),
                    get_active_space: std::mem::transmute(get_active_space),
                    copy_spaces: std::mem::transmute(copy_spaces),
                })
            }
        })
        .as_ref()
}

fn get_connection() -> Option<CGSConnectionID> {
    let funcs = load_cgs_functions()?;
    // SAFETY: CGSMainConnectionID is a simple getter that returns the connection ID.
    let conn = unsafe { (funcs.main_connection_id)() };
    if conn == 0 {
        None
    } else {
        Some(conn)
    }
}

pub fn get_current_space_id() -> Result<u64, String> {
    let funcs = load_cgs_functions().ok_or("CGS APIs not available")?;
    let conn = get_connection().ok_or("Failed to get CGS connection")?;

    // SAFETY: CGSGetActiveSpace is a read-only query that returns the active space ID.
    let space_id = unsafe { (funcs.get_active_space)(conn) };
    if space_id == 0 {
        return Err("Failed to get active space".to_string());
    }

    Ok(space_id)
}

pub fn get_all_spaces() -> Result<Vec<SpaceInfo>, String> {
    let funcs = load_cgs_functions().ok_or("CGS APIs not available")?;
    let conn = get_connection().ok_or("Failed to get CGS connection")?;

    // SAFETY: CGSCopySpaces returns a CFArray of space IDs. We own this reference
    // and must release it (handled by wrap_under_create_rule).
    let spaces_array = unsafe {
        let arr = (funcs.copy_spaces)(conn, CGS_SPACE_USER);
        if arr.is_null() {
            return Err("Failed to get spaces".to_string());
        }
        CFArray::<CFType>::wrap_under_create_rule(arr)
    };

    let current_space_id = get_current_space_id().unwrap_or(0);
    let mut spaces = Vec::new();

    for i in 0..spaces_array.len() {
        if let Some(space_ref) = spaces_array.get(i) {
            // SAFETY: The space reference from CGSCopySpaces is a CFNumber containing the space ID
            let space_num = unsafe {
                CFNumber::wrap_under_get_rule(space_ref.as_CFTypeRef() as CFNumberRef)
            };
            if let Some(space_id) = space_num.to_i64() {
                let space_id = space_id as u64;
                spaces.push(SpaceInfo {
                    id: space_id,
                    index: (i + 1) as u32, // 1-based index
                    display_id: 0,         // TODO: Get display ID for space
                    is_current: space_id == current_space_id,
                });
            }
        }
    }

    Ok(spaces)
}

pub fn get_current_space() -> Result<SpaceInfo, String> {
    let spaces = get_all_spaces()?;
    spaces
        .into_iter()
        .find(|s| s.is_current)
        .ok_or_else(|| "No current space found".to_string())
}

/// Switch to a specific space by index (1-based)
///
/// This uses keyboard simulation (Ctrl+<number>) as the CGS space switching
/// APIs require additional entitlements.
pub fn switch_to_space(index: u32) -> Result<(), String> {
    if index < 1 || index > 9 {
        return Err(format!("Space index must be 1-9, got {}", index));
    }

    // Use keyboard simulation: Ctrl + number key
    simulate_space_switch_keypress(index)
}

fn simulate_space_switch_keypress(index: u32) -> Result<(), String> {
    let key_codes: [CGKeyCode; 9] = [
        18, // 1
        19, // 2
        20, // 3
        21, // 4
        23, // 5
        22, // 6
        26, // 7
        28, // 8
        25, // 9
    ];

    let key_code = key_codes[(index - 1) as usize];

    let source = CGEventSource::new(CGEventSourceStateID::HIDSystemState)
        .map_err(|_| "Failed to create event source")?;

    let key_down = CGEvent::new_keyboard_event(source.clone(), key_code, true)
        .map_err(|_| "Failed to create key down event")?;

    let key_up = CGEvent::new_keyboard_event(source, key_code, false)
        .map_err(|_| "Failed to create key up event")?;

    key_down.set_flags(CGEventFlags::CGEventFlagControl);
    key_up.set_flags(CGEventFlags::CGEventFlagControl);

    key_down.post(CGEventTapLocation::HID);
    key_up.post(CGEventTapLocation::HID);

    Ok(())
}

pub fn is_available() -> bool {
    load_cgs_functions().is_some()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_cgs_available() {
        let available = is_available();
        println!("CGS APIs available: {}", available);
    }

    #[test]
    fn test_get_current_space() {
        if !is_available() {
            println!("CGS APIs not available, skipping test");
            return;
        }
        let result = get_current_space_id();
        println!("Current space result: {:?}", result);
    }

    #[test]
    fn test_get_all_spaces() {
        if !is_available() {
            println!("CGS APIs not available, skipping test");
            return;
        }
        let result = get_all_spaces();
        println!("All spaces result: {:?}", result);
    }
}
