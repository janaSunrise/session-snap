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
