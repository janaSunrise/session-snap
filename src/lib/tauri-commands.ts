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
