import { create } from 'zustand';
import { load, Store } from '@tauri-apps/plugin-store';
import type { Session, SessionMeta, AppSettings } from '@/types';

const STORE_PATH = 'sessions.json';
const SETTINGS_KEY = 'settings';
const SESSIONS_KEY = 'sessions';

interface SessionState {
  sessions: Session[];
  selectedSessionId: string | null;
  isLoading: boolean;
  error: string | null;
  settings: AppSettings;
  loadSessions: () => Promise<void>;
  addSession: (session: Session) => Promise<void>;
  updateSession: (id: string, updates: Partial<Session>) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  selectSession: (id: string | null) => void;
  getSessionMetas: () => SessionMeta[];
  updateSettings: (settings: Partial<AppSettings>) => Promise<void>;
}

const defaultSettings: AppSettings = {
  theme: 'system',
  launchAtLogin: false,
  showInMenuBar: true,
  showInDock: true,
  defaultRestoreOptions: {
    launchMissingApps: true,
    closeOtherWindows: false,
  },
  autoSaveEnabled: false,
  autoSaveIntervalMinutes: 30,
};

let storeInstance: Store | null = null;

async function getStore(): Promise<Store> {
  if (!storeInstance) {
    storeInstance = await load(STORE_PATH);
  }
  return storeInstance;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  sessions: [],
  selectedSessionId: null,
  isLoading: true,
  error: null,
  settings: defaultSettings,

  loadSessions: async () => {
    try {
      set({ isLoading: true, error: null });
      const store = await getStore();
      const sessions = (await store.get<Session[]>(SESSIONS_KEY)) || [];
      const settings = (await store.get<AppSettings>(SETTINGS_KEY)) || defaultSettings;
      set({ sessions, settings, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to load sessions',
        isLoading: false,
      });
    }
  },

  addSession: async (session: Session) => {
    try {
      const store = await getStore();
      const sessions = [...get().sessions, session];
      await store.set(SESSIONS_KEY, sessions);
      set({ sessions });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to save session' });
    }
  },

  updateSession: async (id: string, updates: Partial<Session>) => {
    try {
      const store = await getStore();
      const sessions = get().sessions.map((s) =>
        s.id === id ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s
      );
      await store.set(SESSIONS_KEY, sessions);
      set({ sessions });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to update session' });
    }
  },

  deleteSession: async (id: string) => {
    try {
      const store = await getStore();
      const sessions = get().sessions.filter((s) => s.id !== id);
      await store.set(SESSIONS_KEY, sessions);
      set({
        sessions,
        selectedSessionId: get().selectedSessionId === id ? null : get().selectedSessionId,
      });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to delete session' });
    }
  },

  selectSession: (id: string | null) => {
    set({ selectedSessionId: id });
  },

  getSessionMetas: (): SessionMeta[] => {
    return get().sessions.map((s) => ({
      id: s.id,
      name: s.name,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      windowCount: s.windows.length,
      hotkey: s.hotkey,
      tags: s.tags,
    }));
  },

  updateSettings: async (updates: Partial<AppSettings>) => {
    try {
      const store = await getStore();
      const settings = { ...get().settings, ...updates };
      await store.set(SETTINGS_KEY, settings);
      set({ settings });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to save settings' });
    }
  },
}));
