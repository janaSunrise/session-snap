use core_foundation::base::TCFType;
use core_foundation::boolean::CFBoolean;
use core_foundation::dictionary::CFDictionary;
use core_foundation::string::CFString;
use std::process::Command;

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn AXIsProcessTrusted() -> bool;
    fn AXIsProcessTrustedWithOptions(
        options: *const core_foundation::dictionary::__CFDictionary,
    ) -> bool;
}

pub fn is_accessibility_enabled() -> bool {
    unsafe { AXIsProcessTrusted() }
}

pub fn request_accessibility_permission() -> bool {
    unsafe {
        let key = CFString::new("AXTrustedCheckOptionPrompt");
        let value = CFBoolean::true_value();
        let pairs = [(key, value)];
        let options = CFDictionary::from_CFType_pairs(&pairs);
        AXIsProcessTrustedWithOptions(options.as_concrete_TypeRef())
    }
}

pub fn open_accessibility_preferences() -> Result<(), String> {
    Command::new("open")
        .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
        .spawn()
        .map_err(|e| format!("Failed to open System Preferences: {}", e))?;
    Ok(())
}
