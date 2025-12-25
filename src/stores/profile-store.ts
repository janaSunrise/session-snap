import { create } from 'zustand';
import { load, Store } from '@tauri-apps/plugin-store';
import type {
  Profile,
  ProfileMeta,
  Category,
  AppSettings,
  SwitchOptions,
  SwitchResult,
  SpaceConfig,
} from '@/types';
import {
  registerHotkey,
  unregisterHotkey,
  switchToProfile as switchToProfileCommand,
  preloadProfileApps,
  type WindowToRestore,
} from '@/lib/tauri-commands';

const STORE_PATH = 'profiles.json';
const SETTINGS_KEY = 'settings';
const PROFILES_KEY = 'profiles';
const CATEGORIES_KEY = 'categories';

interface ProfileState {
  profiles: Profile[];
  categories: Category[];
  selectedProfileId: string | null;
  activeProfileId: string | null;
  isLoading: boolean;
  isSwitching: boolean;
  error: string | null;
  settings: AppSettings;

  // Profile actions
  loadProfiles: () => Promise<void>;
  addProfile: (profile: Profile) => Promise<void>;
  updateProfile: (id: string, updates: Partial<Profile>) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  selectProfile: (id: string | null) => void;
  getProfileMetas: () => ProfileMeta[];

  // Category actions
  addCategory: (category: Category) => Promise<void>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  reorderCategories: (orderedIds: string[]) => Promise<void>;

  // Settings
  updateSettings: (settings: Partial<AppSettings>) => Promise<void>;

  // Hotkey
  setHotkey: (id: string, hotkey: string | undefined) => Promise<void>;

  // Switch actions
  switchToProfile: (id: string, options?: Partial<SwitchOptions>) => Promise<SwitchResult>;
  preloadProfile: (id: string) => Promise<void>;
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

const defaultCategory: Category = {
  id: 'default',
  name: 'General',
  color: 'bg-blue-500',
  order: 0,
};

let storePromise: Promise<Store> | null = null;

async function getStore(): Promise<Store> {
  if (!storePromise) {
    storePromise = load(STORE_PATH);
  }
  return storePromise;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  categories: [defaultCategory],
  selectedProfileId: null,
  activeProfileId: null,
  isLoading: true,
  isSwitching: false,
  error: null,
  settings: defaultSettings,

  loadProfiles: async () => {
    try {
      set({ isLoading: true, error: null });
      const store = await getStore();

      // Load data
      const profiles = (await store.get<Profile[]>(PROFILES_KEY)) || [];
      const categories = (await store.get<Category[]>(CATEGORIES_KEY)) || [defaultCategory];
      const settings = (await store.get<AppSettings>(SETTINGS_KEY)) || defaultSettings;

      set({
        profiles,
        categories,
        settings,
        isLoading: false,
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to load profiles',
        isLoading: false,
      });
    }
  },

  addProfile: async (profile: Profile) => {
    try {
      const store = await getStore();
      const profiles = [...get().profiles, profile];
      await store.set(PROFILES_KEY, profiles);
      set({ profiles });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to save profile' });
    }
  },

  updateProfile: async (id: string, updates: Partial<Profile>) => {
    try {
      const store = await getStore();
      const profiles = get().profiles.map((p) =>
        p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
      );
      await store.set(PROFILES_KEY, profiles);
      set({ profiles });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to update profile' });
    }
  },

  deleteProfile: async (id: string) => {
    try {
      const store = await getStore();
      const profile = get().profiles.find((p) => p.id === id);

      // Unregister hotkey if exists
      if (profile?.hotkey) {
        try {
          await unregisterHotkey(profile.hotkey);
        } catch {
          // Ignore unregister errors
        }
      }

      const profiles = get().profiles.filter((p) => p.id !== id);
      await store.set(PROFILES_KEY, profiles);
      set({
        profiles,
        selectedProfileId: get().selectedProfileId === id ? null : get().selectedProfileId,
        activeProfileId: get().activeProfileId === id ? null : get().activeProfileId,
      });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to delete profile' });
    }
  },

  selectProfile: (id: string | null) => {
    set({ selectedProfileId: id });
  },

  getProfileMetas: (): ProfileMeta[] => {
    return get().profiles.map((p) => {
      // Count unique apps
      const uniqueApps = new Set(p.windows.map((w) => w.app.bundleId));
      return {
        id: p.id,
        name: p.name,
        categoryId: p.categoryId,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        windowCount: p.windows.length,
        appCount: uniqueApps.size,
        hotkey: p.hotkey,
        icon: p.icon,
        color: p.color,
      };
    });
  },

  // Category actions
  addCategory: async (category: Category) => {
    try {
      const store = await getStore();
      const categories = [...get().categories, category];
      await store.set(CATEGORIES_KEY, categories);
      set({ categories });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to save category' });
    }
  },

  updateCategory: async (id: string, updates: Partial<Category>) => {
    try {
      const store = await getStore();
      const categories = get().categories.map((c) => (c.id === id ? { ...c, ...updates } : c));
      await store.set(CATEGORIES_KEY, categories);
      set({ categories });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to update category' });
    }
  },

  deleteCategory: async (id: string) => {
    if (id === 'default') {
      set({ error: 'Cannot delete the default category' });
      return;
    }

    try {
      const store = await getStore();

      // Move profiles in this category to default
      const profiles = get().profiles.map((p) =>
        p.categoryId === id ? { ...p, categoryId: 'default' } : p
      );

      const categories = get().categories.filter((c) => c.id !== id);

      await store.set(CATEGORIES_KEY, categories);
      await store.set(PROFILES_KEY, profiles);

      set({ categories, profiles });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to delete category' });
    }
  },

  reorderCategories: async (orderedIds: string[]) => {
    try {
      const store = await getStore();
      const categories = orderedIds
        .map((id, index) => {
          const cat = get().categories.find((c) => c.id === id);
          return cat ? { ...cat, order: index } : null;
        })
        .filter((c): c is Category => c !== null);

      await store.set(CATEGORIES_KEY, categories);
      set({ categories });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to reorder categories' });
    }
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

  setHotkey: async (id: string, hotkey: string | undefined) => {
    const profile = get().profiles.find((p) => p.id === id);
    if (!profile) return;

    try {
      // Unregister old hotkey
      if (profile.hotkey) {
        await unregisterHotkey(profile.hotkey);
      }

      // Register new hotkey
      if (hotkey) {
        await registerHotkey(id, hotkey);
      }

      // Update profile
      const profiles = get().profiles.map((p) =>
        p.id === id ? { ...p, hotkey, updatedAt: new Date().toISOString() } : p
      );

      const store = await getStore();
      await store.set(PROFILES_KEY, profiles);
      set({ profiles });
    } catch (error) {
      console.error('Failed to set hotkey:', error);
      throw error;
    }
  },

  switchToProfile: async (id: string, options?: Partial<SwitchOptions>): Promise<SwitchResult> => {
    const profile = get().profiles.find((p) => p.id === id);
    if (!profile) {
      throw new Error('Profile not found');
    }

    const defaultOptions: SwitchOptions = {
      mode: 'merge',
      launchMissingApps: get().settings.defaultRestoreOptions.launchMissingApps,
      closeUnmatchedApps: get().settings.defaultRestoreOptions.closeOtherWindows,
      animateTransition: true,
    };

    const finalOptions = { ...defaultOptions, ...options };

    try {
      set({ isSwitching: true });

      // Convert profile windows to restore format
      const windowsToRestore: WindowToRestore[] = profile.windows.map((w) => ({
        bundle_id: w.app.bundleId,
        bounds: {
          x: w.bounds.x,
          y: w.bounds.y,
          width: w.bounds.width,
          height: w.bounds.height,
        },
      }));

      // Execute the switch
      const result = await switchToProfileCommand(
        windowsToRestore,
        finalOptions.mode === 'replace' && finalOptions.closeUnmatchedApps,
        finalOptions.launchMissingApps
      );

      // Update active profile
      set({ activeProfileId: id, isSwitching: false });

      return {
        restoredWindows: result.restored_windows,
        launchedApps: result.launched_apps,
        closedApps: result.closed_apps,
        spaceSwitched: false,
        durationMs: result.duration_ms,
      };
    } catch (error) {
      set({ isSwitching: false });
      throw error;
    }
  },

  preloadProfile: async (id: string) => {
    const profile = get().profiles.find((p) => p.id === id);
    if (!profile) return;

    // Get unique bundle IDs
    const bundleIds = [...new Set(profile.windows.map((w) => w.app.bundleId))];

    try {
      await preloadProfileApps(bundleIds);
    } catch (error) {
      console.error('Failed to preload apps:', error);
    }
  },
}));

// Helper to create a default space config
export function createDefaultSpaceConfig(): SpaceConfig {
  return {
    capturedSpaceCount: 1,
    windowSpaceMapping: [],
    restoreSpaces: false,
  };
}
