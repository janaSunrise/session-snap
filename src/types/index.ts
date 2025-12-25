export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Display {
  id: string;
  name: string;
  bounds: WindowBounds;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface AppInfo {
  bundleId: string;
  name: string;
  path: string;
  iconPath?: string;
}

export interface CapturedWindow {
  id: string;
  app: AppInfo;
  title: string;
  bounds: WindowBounds;
  displayId: string;
  spaceIndex?: number;
  isMinimized: boolean;
  isFullscreen: boolean;
}

export interface DisplayConfig {
  displays: Display[];
  arrangement: 'single' | 'horizontal' | 'vertical' | 'mixed';
}

export interface Session {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  windows: CapturedWindow[];
  displayConfig: DisplayConfig;
  hotkey?: string;
  tags?: string[];
}

export interface SessionMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  windowCount: number;
  hotkey?: string;
  tags?: string[];
}

export interface RestoreOptions {
  launchMissingApps: boolean;
  closeOtherWindows: boolean;
  targetDisplay?: string;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  launchAtLogin: boolean;
  showInMenuBar: boolean;
  showInDock: boolean;
  defaultRestoreOptions: RestoreOptions;
  autoSaveEnabled: boolean;
  autoSaveIntervalMinutes: number;
}

// ============================================
// Profile System Types (replaces Sessions)
// ============================================

export interface Category {
  id: string;
  name: string;
  color: string; // Tailwind color class (e.g., 'bg-blue-500') or hex
  icon?: string; // Lucide icon name
  order: number;
}

export interface SpaceConfig {
  capturedSpaceCount: number;
  windowSpaceMapping: { windowId: string; spaceIndex: number }[];
  restoreSpaces: boolean;
}

export interface Profile {
  id: string;
  name: string;
  categoryId?: string;
  createdAt: string;
  updatedAt: string;
  windows: CapturedWindow[];
  displayConfig: DisplayConfig;
  spaceConfig: SpaceConfig;
  hotkey?: string;
  tags?: string[];
  description?: string;
  icon?: string; // Lucide icon name
  color?: string; // Accent color
}

export interface ProfileMeta {
  id: string;
  name: string;
  categoryId?: string;
  createdAt: string;
  updatedAt: string;
  windowCount: number;
  appCount: number;
  hotkey?: string;
  icon?: string;
  color?: string;
}

export type SwitchMode = 'replace' | 'merge' | 'add';

export interface SwitchOptions {
  mode: SwitchMode;
  launchMissingApps: boolean;
  closeUnmatchedApps: boolean; // For 'replace' mode
  animateTransition: boolean;
  switchToSpace?: number; // Target space for 'add' mode
}

export interface SwitchResult {
  restoredWindows: number;
  launchedApps: string[];
  closedApps: string[];
  spaceSwitched: boolean;
  durationMs: number;
}

export interface SpaceInfo {
  id: number;
  index: number; // 1-based
  displayId: number;
  isCurrent: boolean;
}
