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

export interface BrowserTab {
  url: string;
  title: string;
  favicon?: string;
}

export interface BrowserWindow extends CapturedWindow {
  browser: 'safari' | 'chrome' | 'firefox' | 'arc';
  tabs: BrowserTab[];
  activeTabIndex: number;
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
