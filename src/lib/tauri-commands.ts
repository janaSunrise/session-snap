import { invoke } from '@tauri-apps/api/core';

export interface PermissionStatus {
  is_granted: boolean;
  can_request: boolean;
}

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AppInfo {
  bundle_id: string;
  name: string;
  path: string;
  pid: number;
}

export interface WindowInfo {
  id: string;
  app: AppInfo;
  title: string;
  bounds: WindowBounds;
  is_minimized: boolean;
  is_fullscreen: boolean;
  display_id: number;
}

export interface DisplayInfo {
  id: number;
  name: string;
  bounds: WindowBounds;
  scale_factor: number;
  is_primary: boolean;
}

export function checkAccessibilityPermission(): Promise<PermissionStatus> {
  return invoke<PermissionStatus>('check_accessibility_permission');
}

export function requestAccessibilityPermission(): Promise<boolean> {
  return invoke<boolean>('request_accessibility_permission');
}

export function openAccessibilitySettings(): Promise<void> {
  return invoke<void>('open_accessibility_settings');
}

export function getAllWindows(): Promise<WindowInfo[]> {
  return invoke<WindowInfo[]>('get_all_windows');
}

export function getDisplays(): Promise<DisplayInfo[]> {
  return invoke<DisplayInfo[]>('get_displays');
}

export function moveWindow(pid: number, windowIndex: number, x: number, y: number): Promise<void> {
  return invoke<void>('move_window', { pid, windowIndex, x, y });
}

export function resizeWindow(
  pid: number,
  windowIndex: number,
  width: number,
  height: number
): Promise<void> {
  return invoke<void>('resize_window', { pid, windowIndex, width, height });
}

export function focusWindow(pid: number, windowIndex: number): Promise<void> {
  return invoke<void>('focus_window', { pid, windowIndex });
}

export interface CapturedSession {
  windows: WindowInfo[];
  displays: DisplayInfo[];
}

export function captureSession(): Promise<CapturedSession> {
  return invoke<CapturedSession>('capture_session');
}

export interface WindowToRestore {
  bundle_id: string;
  bounds: WindowBounds;
}

export interface RestoreResult {
  restored: number;
  missing_apps: string[];
}

export function restoreSession(windows: WindowToRestore[]): Promise<RestoreResult> {
  return invoke<RestoreResult>('restore_session', { windows });
}

export function launchApp(bundleId: string): Promise<void> {
  return invoke<void>('launch_app', { bundleId });
}

export function getRunningAppBundleIds(): Promise<string[]> {
  return invoke<string[]>('get_running_app_bundle_ids');
}

export function registerHotkey(id: string, shortcut: string): Promise<void> {
  return invoke<void>('register_hotkey', { id, shortcut });
}

export function unregisterHotkey(shortcut: string): Promise<void> {
  return invoke<void>('unregister_hotkey', { shortcut });
}

// ============================================
// Profile System Commands
// ============================================

export interface SpaceInfo {
  id: number;
  index: number;
  display_id: number;
  is_current: boolean;
}

export interface CapturedProfile {
  windows: WindowInfo[];
  displays: DisplayInfo[];
  spaces: SpaceInfo[];
  current_space_index: number;
}

export interface SwitchResult {
  restored_windows: number;
  launched_apps: string[];
  closed_apps: string[];
  duration_ms: number;
}

export function captureProfile(): Promise<CapturedProfile> {
  return invoke<CapturedProfile>('capture_profile');
}

export function switchToProfile(
  windows: WindowToRestore[],
  closeUnmatched: boolean,
  launchMissing: boolean
): Promise<SwitchResult> {
  return invoke<SwitchResult>('switch_to_profile', {
    windows,
    closeUnmatched,
    launchMissing,
  });
}

export function preloadProfileApps(bundleIds: string[]): Promise<void> {
  return invoke<void>('preload_profile_apps', { bundleIds });
}

export function closeOtherApps(keepBundleIds: string[]): Promise<string[]> {
  return invoke<string[]>('close_other_apps', { keepBundleIds });
}

// ============================================
// Spaces (Virtual Desktops) Commands
// ============================================

export function getCurrentSpace(): Promise<SpaceInfo> {
  return invoke<SpaceInfo>('get_current_space');
}

export function getAllSpaces(): Promise<SpaceInfo[]> {
  return invoke<SpaceInfo[]>('get_all_spaces');
}

export function switchToSpace(index: number): Promise<void> {
  return invoke<void>('switch_to_space', { index });
}

export function isSpacesAvailable(): Promise<boolean> {
  return invoke<boolean>('is_spaces_available');
}
