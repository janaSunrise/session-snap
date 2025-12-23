import { useEffect } from 'react';

import { Layout } from '@/components/layout/layout';
import { SessionList } from '@/components/session-list';
import { EmptyState } from '@/components/empty-state';
import { PermissionGuard } from '@/components/permission-guard';
import { useTheme } from '@/hooks/use-theme';
import { useSessionStore } from '@/stores/session-store';

import './App.css';

export function App() {
  const { resolvedTheme } = useTheme();
  const { sessions, selectedSessionId, isLoading, loadSessions, selectSession, getSessionMetas } =
    useSessionStore();

  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleCapture = () => {
    console.log('TODO: Capture session');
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
        sidebar={
          <SessionList
            sessions={sessionMetas}
            selectedId={selectedSessionId ?? undefined}
            onSelect={selectSession}
          />
        }
      >
        {sessions.length === 0 ? (
          <EmptyState onCapture={handleCapture} />
        ) : (
          <div className="flex h-full items-center justify-center p-8">
            <div className="text-center text-muted-foreground">
              {selectedSessionId ? (
                <p>Session preview will be implemented soon.</p>
              ) : (
                <p>Select a session from the sidebar to view details</p>
              )}
            </div>
          </div>
        )}
      </Layout>
    </PermissionGuard>
  );
}

export default App;
