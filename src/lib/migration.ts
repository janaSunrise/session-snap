import { load } from '@tauri-apps/plugin-store';
import type { Session, Profile, Category, SpaceConfig, CapturedWindow } from '@/types';

const OLD_STORE_PATH = 'sessions.json';
const NEW_STORE_PATH = 'profiles.json';
const MIGRATION_VERSION = 2;

interface MigrationResult {
  migrated: boolean;
  profileCount: number;
  error?: string;
}

/**
 * Convert a session's CapturedWindow to the profile format
 */
function convertWindow(window: CapturedWindow): CapturedWindow {
  return {
    ...window,
    // Ensure spaceIndex is defined
    spaceIndex: window.spaceIndex ?? 1,
  };
}

/**
 * Create default space config for migrated sessions
 */
function createDefaultSpaceConfig(): SpaceConfig {
  return {
    capturedSpaceCount: 1,
    windowSpaceMapping: [],
    restoreSpaces: false,
  };
}

/**
 * Convert a session to a profile
 */
function sessionToProfile(session: Session): Profile {
  return {
    id: session.id,
    name: session.name,
    categoryId: 'default',
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    windows: session.windows.map(convertWindow),
    displayConfig: session.displayConfig,
    spaceConfig: createDefaultSpaceConfig(),
    hotkey: session.hotkey,
    tags: session.tags,
    description: undefined,
    icon: undefined,
    color: undefined,
  };
}

/**
 * Check if migration is needed
 */
export async function needsMigration(): Promise<boolean> {
  try {
    // Check if new store exists with migration version
    const newStore = await load(NEW_STORE_PATH);
    const version = await newStore.get<number>('migrationVersion');

    if (version && version >= MIGRATION_VERSION) {
      return false; // Already migrated
    }

    // Check if old store has data
    const oldStore = await load(OLD_STORE_PATH);
    const sessions = await oldStore.get<Session[]>('sessions');

    return sessions !== null && sessions !== undefined && sessions.length > 0;
  } catch {
    return false;
  }
}

/**
 * Migrate sessions to profiles
 */
export async function migrateSessionsToProfiles(): Promise<MigrationResult> {
  try {
    // Load old store
    const oldStore = await load(OLD_STORE_PATH);
    const sessions = await oldStore.get<Session[]>('sessions');
    const settings = await oldStore.get<unknown>('settings');

    if (!sessions || sessions.length === 0) {
      return {
        migrated: false,
        profileCount: 0,
        error: 'No sessions to migrate',
      };
    }

    // Convert sessions to profiles
    const profiles: Profile[] = sessions.map(sessionToProfile);

    // Create default category
    const defaultCategory: Category = {
      id: 'default',
      name: 'General',
      color: 'bg-blue-500',
      order: 0,
    };

    // Load new store and save
    const newStore = await load(NEW_STORE_PATH);

    // Backup old sessions in new store (just in case)
    await newStore.set('sessions_backup', sessions);

    // Save profiles and categories
    await newStore.set('profiles', profiles);
    await newStore.set('categories', [defaultCategory]);

    // Copy settings if they exist
    if (settings) {
      await newStore.set('settings', settings);
    }

    // Set migration version
    await newStore.set('migrationVersion', MIGRATION_VERSION);

    return {
      migrated: true,
      profileCount: profiles.length,
    };
  } catch (error) {
    return {
      migrated: false,
      profileCount: 0,
      error: error instanceof Error ? error.message : 'Migration failed',
    };
  }
}

/**
 * Run migration if needed
 */
export async function runMigrationIfNeeded(): Promise<MigrationResult> {
  const needsMigrate = await needsMigration();

  if (!needsMigrate) {
    return {
      migrated: false,
      profileCount: 0,
    };
  }

  return migrateSessionsToProfiles();
}
