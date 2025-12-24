import { useEffect, useMemo, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { toast } from 'sonner';

import { Layout } from '@/components/layout/layout';
import { SessionList } from '@/components/session-list';
import { SessionPreview } from '@/components/session-preview';
import { EmptyState } from '@/components/empty-state';
import { PermissionGuard } from '@/components/permission-guard';
import { CaptureDialog } from '@/components/capture-dialog';
import { Toaster } from '@/components/ui/sonner';
import { useTheme } from '@/hooks/use-theme';
import { useSessionStore } from '@/stores/session-store';
import { restoreSession, type WindowToRestore } from '@/lib/tauri-commands';
import type { Session } from '@/types';

import './App.css';

export function App() {
  const { resolvedTheme } = useTheme();
  const {
    sessions,
    selectedSessionId,
    isLoading,
    loadSessions,
    selectSession,
    updateSession,
    deleteSession,
    getSessionMetas,
  } = useSessionStore();
  const [captureOpen, setCaptureOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const sessionsRef = useRef<Session[]>(sessions);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    const unlisten = listen<{ session_id: string }>('hotkey-triggered', async (event) => {
      const sessionId = event.payload.session_id;
      const session = sessionsRef.current.find((s) => s.id === sessionId);

      if (!session) {
        toast.error('Session not found');
        return;
      }

      try {
        const windowsToRestore: WindowToRestore[] = session.windows.map((w) => ({
          bundle_id: w.app.bundleId,
          bounds: w.bounds,
        }));

        const result = await restoreSession(windowsToRestore);

        if (result.restored > 0) {
          toast.success(`Restored ${session.name}`, {
            description: `${result.restored} windows restored`,
          });
        }

        if (result.missing_apps.length > 0) {
          toast.warning('Some apps are not running', {
            description: `${result.missing_apps.length} apps need to be launched`,
          });
        }
      } catch (error) {
        console.error('Failed to restore session via hotkey:', error);
        toast.error('Failed to restore session');
      }
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, []);

  const handleCapture = () => {
    setCaptureOpen(true);
  };

  const handleRename = (id: string, newName: string) => {
    updateSession(id, { name: newName });
  };

  const handleDelete = (id: string) => {
    deleteSession(id);
  };

  const sessionMetas = getSessionMetas();

  // Filter sessions based on search query
  const filteredSessionMetas = useMemo(() => {
    if (!searchQuery.trim()) return sessionMetas;
    const query = searchQuery.toLowerCase();
    return sessionMetas.filter((s) => s.name.toLowerCase().includes(query));
  }, [sessionMetas, searchQuery]);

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

  const selectedSession = selectedSessionId
    ? sessions.find((s) => s.id === selectedSessionId)
    : null;

  return (
    <PermissionGuard>
      <Layout
        onCapture={handleCapture}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectSession={selectSession}
        sidebar={
          <SessionList
            sessions={filteredSessionMetas}
            selectedId={selectedSessionId ?? undefined}
            onSelect={selectSession}
            onRename={handleRename}
            onDelete={handleDelete}
            searchQuery={searchQuery}
          />
        }
      >
        {sessions.length === 0 ? (
          <EmptyState onCapture={handleCapture} />
        ) : selectedSession ? (
          <SessionPreview session={selectedSession} />
        ) : (
          <div className="flex h-full items-center justify-center p-8">
            <div className="text-center text-muted-foreground">
              <p>Select a session from the sidebar to view details</p>
            </div>
          </div>
        )}
      </Layout>
      <CaptureDialog open={captureOpen} onOpenChange={setCaptureOpen} />
      <Toaster />
    </PermissionGuard>
  );
}

export default App;
