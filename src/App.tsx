import { useEffect, useMemo, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { toast } from 'sonner';

import { Layout } from '@/components/layout/layout';
import { ProfileList } from '@/components/profile-list';
import { SessionPreview } from '@/components/session-preview';
import { EmptyState } from '@/components/empty-state';
import { PermissionGuard } from '@/components/permission-guard';
import { CaptureDialog } from '@/components/capture-dialog';
import { SwitchDialog } from '@/components/switch-dialog';
import { TransitionOverlay } from '@/components/transition-overlay';
import { Toaster } from '@/components/ui/sonner';
import { useTheme } from '@/hooks/use-theme';
import { useProfileStore } from '@/stores/profile-store';
import { runMigrationIfNeeded } from '@/lib/migration';
import type { Profile, SwitchMode } from '@/types';

import './App.css';

export function App() {
  const { resolvedTheme } = useTheme();
  const {
    profiles,
    categories,
    selectedProfileId,
    activeProfileId,
    isLoading,
    isSwitching,
    loadProfiles,
    selectProfile,
    updateProfile,
    deleteProfile,
    getProfileMetas,
    switchToProfile,
  } = useProfileStore();

  const [captureOpen, setCaptureOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [switchDialogOpen, setSwitchDialogOpen] = useState(false);
  const [switchTargetId, setSwitchTargetId] = useState<string | null>(null);
  const profilesRef = useRef<Profile[]>(profiles);

  useEffect(() => {
    profilesRef.current = profiles;
  }, [profiles]);

  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    async function init() {
      // Run migration if needed (converts old sessions to profiles)
      await runMigrationIfNeeded();
      // Load profiles
      loadProfiles();
    }
    init();
  }, [loadProfiles]);

  // Listen for hotkey-triggered events
  useEffect(() => {
    const unlisten = listen<{ session_id: string }>('hotkey-triggered', async (event) => {
      const profileId = event.payload.session_id;
      const profile = profilesRef.current.find((p) => p.id === profileId);

      if (!profile) {
        toast.error('Profile not found');
        return;
      }

      try {
        const result = await switchToProfile(profileId, { mode: 'merge' });

        if (result.restoredWindows > 0) {
          toast.success(`Switched to ${profile.name}`, {
            description: `${result.restoredWindows} windows restored in ${result.durationMs}ms`,
          });
        }

        if (result.launchedApps.length > 0) {
          toast.info('Launched missing apps', {
            description: `${result.launchedApps.length} apps started`,
          });
        }
      } catch (error) {
        console.error('Failed to switch profile via hotkey:', error);
        toast.error('Failed to switch profile');
      }
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [switchToProfile]);

  const handleCapture = () => {
    setCaptureOpen(true);
  };

  const handleRename = (id: string, newName: string) => {
    updateProfile(id, { name: newName });
  };

  const handleDelete = (id: string) => {
    deleteProfile(id);
  };

  const handleQuickSwitch = (id: string) => {
    setSwitchTargetId(id);
    setSwitchDialogOpen(true);
  };

  const handleSwitch = async (mode: SwitchMode) => {
    if (!switchTargetId) return;

    try {
      const result = await switchToProfile(switchTargetId, { mode });
      setSwitchDialogOpen(false);
      setSwitchTargetId(null);

      const profile = profiles.find((p) => p.id === switchTargetId);
      toast.success(`Switched to ${profile?.name}`, {
        description: `${result.restoredWindows} windows restored in ${result.durationMs}ms`,
      });
    } catch (error) {
      console.error('Failed to switch profile:', error);
      toast.error('Failed to switch profile');
    }
  };

  const profileMetas = getProfileMetas();

  // Filter profiles based on search query
  const filteredProfileMetas = useMemo(() => {
    if (!searchQuery.trim()) return profileMetas;
    const query = searchQuery.toLowerCase();
    return profileMetas.filter((p) => p.name.toLowerCase().includes(query));
  }, [profileMetas, searchQuery]);

  if (isLoading) {
    return (
      <PermissionGuard>
        <Layout>
          <div className="flex h-full items-center justify-center">
            <div className="text-muted-foreground">Loading...</div>
          </div>
        </Layout>
      </PermissionGuard>
    );
  }

  const selectedProfile = selectedProfileId
    ? profiles.find((p) => p.id === selectedProfileId)
    : null;

  const switchTargetProfile = switchTargetId
    ? profiles.find((p) => p.id === switchTargetId)
    : null;

  return (
    <PermissionGuard>
      <Layout
        onCapture={handleCapture}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectProfile={selectProfile}
        sidebar={
          <ProfileList
            profiles={filteredProfileMetas}
            categories={categories}
            selectedId={selectedProfileId ?? undefined}
            activeId={activeProfileId ?? undefined}
            onSelect={selectProfile}
            onRename={handleRename}
            onDelete={handleDelete}
            onQuickSwitch={handleQuickSwitch}
            searchQuery={searchQuery}
          />
        }
      >
        {profiles.length === 0 ? (
          <EmptyState onCapture={handleCapture} />
        ) : selectedProfile ? (
          <SessionPreview session={selectedProfile} />
        ) : (
          <div className="flex h-full items-center justify-center p-8">
            <div className="text-center text-muted-foreground">
              <p>Select a profile from the sidebar to view details</p>
            </div>
          </div>
        )}
      </Layout>

      <CaptureDialog open={captureOpen} onOpenChange={setCaptureOpen} />

      <SwitchDialog
        open={switchDialogOpen}
        onOpenChange={setSwitchDialogOpen}
        profileName={switchTargetProfile?.name ?? ''}
        onSwitch={handleSwitch}
        isSwitching={isSwitching}
      />

      <TransitionOverlay
        isVisible={isSwitching}
        profileName={switchTargetProfile?.name}
      />

      <Toaster />
    </PermissionGuard>
  );
}

export default App;
