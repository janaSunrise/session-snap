import { useEffect, useState } from 'react';

import { Layout } from '@/components/layout/layout';
import { SessionList } from '@/components/session-list';
import { SessionPreview } from '@/components/session-preview';
import { EmptyState } from '@/components/empty-state';
import { PermissionGuard } from '@/components/permission-guard';
import { CaptureDialog } from '@/components/capture-dialog';
import { useTheme } from '@/hooks/use-theme';
import { useSessionStore } from '@/stores/session-store';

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

  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleCapture = () => {
    setCaptureOpen(true);
  };

  const handleRename = (id: string, newName: string) => {
    updateSession(id, { name: newName });
  };

  const handleDelete = (id: string) => {
    deleteSession(id);
  };

  const sessionMetas = getSessionMetas().map((meta) => ({
    id: meta.id,
    name: meta.name,
    windowCount: meta.windowCount,
    createdAt: new Date(meta.createdAt),
  }));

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

  return (
    <PermissionGuard>
      <Layout
        onCapture={handleCapture}
        sidebar={
          <SessionList
            sessions={sessionMetas}
            selectedId={selectedSessionId ?? undefined}
            onSelect={selectSession}
            onRename={handleRename}
            onDelete={handleDelete}
          />
        }
      >
        {sessions.length === 0 ? (
          <EmptyState onCapture={handleCapture} />
        ) : selectedSessionId ? (
          <SessionPreview session={sessions.find((s) => s.id === selectedSessionId)!} />
        ) : (
          <div className="flex h-full items-center justify-center p-8">
            <div className="text-center text-muted-foreground">
              <p>Select a session from the sidebar to view details</p>
            </div>
          </div>
        )}
      </Layout>
      <CaptureDialog open={captureOpen} onOpenChange={setCaptureOpen} />
    </PermissionGuard>
  );
}

export default App;
