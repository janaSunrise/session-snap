import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import {
  restoreSession,
  launchApp,
  getRunningAppBundleIds,
  type WindowToRestore,
} from '@/lib/tauri-commands';
import { useSessionStore } from '@/stores/session-store';

import {
  Monitor,
  Clock,
  AppWindow,
  Play,
  Loader2,
  AlertCircle,
  Rocket,
  Keyboard,
  X,
} from 'lucide-react';

import type { Session } from '@/types';

interface SessionPreviewProps {
  session: Session;
}

interface RestoreState {
  isRestoring: boolean;
  result: { restored: number; missingApps: string[] } | null;
  isLaunching: boolean;
  launchProgress?: string;
}

export function SessionPreview({ session }: SessionPreviewProps) {
  const [restoreState, setRestoreState] = useState<RestoreState>({
    isRestoring: false,
    result: null,
    isLaunching: false,
  });
  const [editingHotkey, setEditingHotkey] = useState(false);
  const [hotkeyInput, setHotkeyInput] = useState('');
  const [missingAppsPreCheck, setMissingAppsPreCheck] = useState<
    { name: string; bundleId: string }[]
  >([]);
  const [isCheckingApps, setIsCheckingApps] = useState(false);
  const setHotkey = useSessionStore((s) => s.setHotkey);

  const uniqueApps = useMemo(() => {
    const apps = new Map<string, { name: string; count: number; bundleId: string }>();
    session.windows.forEach((w) => {
      const existing = apps.get(w.app.bundleId);
      if (existing) {
        existing.count++;
      } else {
        apps.set(w.app.bundleId, { name: w.app.name, count: 1, bundleId: w.app.bundleId });
      }
    });
    return Array.from(apps.values()).sort((a, b) => b.count - a.count);
  }, [session.windows]);

  // Check which apps are running when session changes
  useEffect(() => {
    async function checkRunningApps() {
      setIsCheckingApps(true);
      try {
        const runningBundleIds = await getRunningAppBundleIds();
        const runningSet = new Set(runningBundleIds);
        const missing = uniqueApps
          .filter((app) => !runningSet.has(app.bundleId))
          .map((app) => ({ name: app.name, bundleId: app.bundleId }));
        setMissingAppsPreCheck(missing);
      } catch (error) {
        console.error('Failed to check running apps:', error);
        setMissingAppsPreCheck([]);
      } finally {
        setIsCheckingApps(false);
      }
    }
    checkRunningApps();
  }, [session.id, uniqueApps]);

  // Helper to get app name from bundle ID
  const getAppName = (bundleId: string): string => {
    const app = uniqueApps.find((a) => a.bundleId === bundleId);
    if (app) return app.name;
    // Fallback: extract name from bundle ID (e.g., "com.apple.Safari" -> "Safari")
    const parts = bundleId.split('.');
    return parts[parts.length - 1] || bundleId;
  };

  const handleRestore = async (autoLaunch: boolean = false) => {
    setRestoreState({ isRestoring: true, result: null, isLaunching: false });
    try {
      const windowsToRestore: WindowToRestore[] = session.windows.map((w) => ({
        bundle_id: w.app.bundleId,
        bounds: w.bounds,
      }));
      const result = await restoreSession(windowsToRestore);
      const newResult = { restored: result.restored, missingApps: result.missing_apps };

      setRestoreState({ isRestoring: false, result: newResult, isLaunching: false });

      if (autoLaunch && result.missing_apps.length > 0) {
        setTimeout(() => handleLaunchMissing(), 100);
      }
    } catch (error) {
      console.error('Failed to restore session:', error);
      setRestoreState({ isRestoring: false, result: null, isLaunching: false });
    }
  };

  const handleLaunchMissing = async () => {
    if (!restoreState.result?.missingApps.length) return;
    setRestoreState((s) => ({ ...s, isLaunching: true, launchProgress: 'Preparing...' }));

    try {
      const apps = restoreState.result.missingApps;
      for (let i = 0; i < apps.length; i++) {
        const bundleId = apps[i];
        const appName = uniqueApps.find((a) => a.bundleId === bundleId)?.name || bundleId;

        setRestoreState((s) => ({
          ...s,
          launchProgress: `Launching ${appName}... (${i + 1}/${apps.length})`,
        }));

        try {
          await launchApp(bundleId);
        } catch (error) {
          console.error('Failed to launch app:', bundleId, error);
        }

        // Small delay between launches
        await new Promise((r) => setTimeout(r, 500));
      }

      // Wait for apps to fully launch and create windows
      setRestoreState((s) => ({ ...s, launchProgress: 'Waiting for apps to open...' }));
      await new Promise((r) => setTimeout(r, 3000));

      setRestoreState((s) => ({ ...s, launchProgress: 'Restoring windows...' }));
      await handleRestore();
    } catch (error) {
      console.error('Failed to launch apps:', error);
      setRestoreState((s) => ({ ...s, isLaunching: false, launchProgress: undefined }));
    }
  };

  const handleSetHotkey = async () => {
    if (!hotkeyInput.trim()) {
      toast.error('Please enter a hotkey');
      return;
    }

    try {
      await setHotkey(session.id, hotkeyInput);
      toast.success('Hotkey set successfully');
      setEditingHotkey(false);
      setHotkeyInput('');
    } catch (error) {
      console.error('Failed to set hotkey:', error);
      toast.error('Failed to set hotkey');
    }
  };

  const handleRemoveHotkey = async () => {
    try {
      await setHotkey(session.id, undefined);
      toast.success('Hotkey removed');
    } catch (error) {
      console.error('Failed to remove hotkey:', error);
      toast.error('Failed to remove hotkey');
    }
  };

  return (
    <div className="space-y-4 p-4">
      <div>
        <div className="flex items-start justify-between">
          <h1 className="text-xl font-semibold">{session.name}</h1>
          {session.hotkey && (
            <Badge variant="secondary" className="gap-1">
              <Keyboard className="h-3 w-3" />
              {session.hotkey}
              <button onClick={handleRemoveHotkey} className="ml-1 rounded-sm hover:bg-muted">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
        </div>
        <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <AppWindow className="h-4 w-4" />
            {session.windows.length} windows
          </span>
          <span className="flex items-center gap-1">
            <Monitor className="h-4 w-4" />
            {session.displayConfig.displays.length} display
            {session.displayConfig.displays.length !== 1 ? 's' : ''}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-4 w-4" />
            {formatDate(new Date(session.createdAt))}
          </span>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          onClick={() => handleRestore(true)}
          disabled={
            restoreState.isRestoring || restoreState.isLaunching || session.windows.length === 0
          }
          className="flex-1 gap-2"
        >
          {restoreState.isRestoring ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Restoring...
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Restore Session
            </>
          )}
        </Button>

        {!session.hotkey && !editingHotkey && (
          <Button variant="outline" onClick={() => setEditingHotkey(true)} className="gap-2">
            <Keyboard className="h-4 w-4" />
            Set Hotkey
          </Button>
        )}
      </div>

      {editingHotkey && (
        <Card>
          <CardContent className="p-3">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Enter hotkey (e.g., CmdOrCtrl+Shift+1)
              </p>
              <div className="flex gap-2">
                <Input
                  value={hotkeyInput}
                  onChange={(e) => setHotkeyInput(e.target.value)}
                  placeholder="CmdOrCtrl+Shift+1"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSetHotkey();
                    if (e.key === 'Escape') setEditingHotkey(false);
                  }}
                />
                <Button onClick={handleSetHotkey} size="sm">
                  Save
                </Button>
                <Button onClick={() => setEditingHotkey(false)} size="sm" variant="outline">
                  Cancel
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pre-restore warning for missing apps */}
      {!restoreState.result && !isCheckingApps && missingAppsPreCheck.length > 0 && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <div>
                <div className="text-sm font-medium">
                  {missingAppsPreCheck.length} app
                  {missingAppsPreCheck.length !== 1 ? 's' : ''} not running
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {missingAppsPreCheck.map((app) => app.name).join(', ')}
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  These apps will be launched automatically when you restore.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {restoreState.result && (
        <Card
          className={
            restoreState.result.missingApps.length > 0
              ? 'border-amber-500/50'
              : 'border-green-500/50'
          }
        >
          <CardContent className="p-3">
            <div className="flex items-start gap-2">
              {restoreState.result.missingApps.length > 0 ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              ) : (
                <Play className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
              )}
              <div className="flex-1">
                <div className="text-sm font-medium">
                  {restoreState.result.restored} window
                  {restoreState.result.restored !== 1 ? 's' : ''} restored
                </div>
                {restoreState.result.missingApps.length > 0 && (
                  <div className="mt-1">
                    <div className="text-xs text-muted-foreground">
                      {restoreState.result.missingApps.length} app
                      {restoreState.result.missingApps.length !== 1 ? 's' : ''} not running:{' '}
                      {restoreState.result.missingApps.map(getAppName).join(', ')}
                    </div>
                    <div className="mt-2 space-y-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full gap-1.5"
                        onClick={handleLaunchMissing}
                        disabled={restoreState.isLaunching}
                      >
                        {restoreState.isLaunching ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            {restoreState.launchProgress || 'Launching...'}
                          </>
                        ) : (
                          <>
                            <Rocket className="h-3 w-3" />
                            Launch Missing Apps
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Layout Preview</CardTitle>
        </CardHeader>
        <CardContent>
          <LayoutPreview session={session} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Applications ({uniqueApps.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {uniqueApps.length === 0 ? (
            <div className="py-4 text-center text-sm text-muted-foreground">No applications</div>
          ) : (
            <div className="space-y-1.5">
              {uniqueApps.map((app) => (
                <div
                  key={app.name}
                  className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2"
                >
                  <span className="text-sm">{app.name}</span>
                  <Badge variant="secondary">
                    {app.count} window{app.count !== 1 ? 's' : ''}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Windows ({session.windows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {session.windows.length === 0 ? (
            <div className="py-4 text-center text-sm text-muted-foreground">
              No windows in this session
            </div>
          ) : (
            <div className="space-y-1">
              {session.windows.map((window, idx) => (
                <div
                  key={window.id}
                  className="flex items-center gap-2 rounded-md py-1.5 px-2 hover:bg-muted/50 transition-colors"
                >
                  <span className="w-5 text-xs text-muted-foreground">{idx + 1}</span>
                  <span className="min-w-20 text-sm font-medium">{window.app.name}</span>
                  <Separator orientation="vertical" className="h-4" />
                  <span className="flex-1 truncate text-sm text-muted-foreground">
                    {window.title || 'Untitled'}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {Math.round(window.bounds.width)}×{Math.round(window.bounds.height)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface LayoutPreviewProps {
  session: Session;
}

function LayoutPreview({ session }: LayoutPreviewProps) {
  const { bounds, scale, windows } = useMemo(() => {
    const displays = session.displayConfig.displays;
    if (displays.length === 0) {
      return { bounds: { minX: 0, minY: 0, maxX: 1920, maxY: 1080 }, scale: 0.1, windows: [] };
    }

    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;

    displays.forEach((d) => {
      minX = Math.min(minX, d.bounds.x);
      minY = Math.min(minY, d.bounds.y);
      maxX = Math.max(maxX, d.bounds.x + d.bounds.width);
      maxY = Math.max(maxY, d.bounds.y + d.bounds.height);
    });

    const totalWidth = maxX - minX;
    const totalHeight = maxY - minY;
    const scale = Math.min(320 / totalWidth, 180 / totalHeight);

    const mappedWindows = session.windows
      .filter((w) => !w.isMinimized)
      .map((w) => ({
        ...w,
        relX: (w.bounds.x - minX) * scale,
        relY: (w.bounds.y - minY) * scale,
        relW: w.bounds.width * scale,
        relH: w.bounds.height * scale,
      }));

    return {
      bounds: { minX, minY, maxX, maxY },
      scale,
      windows: mappedWindows,
    };
  }, [session]);

  const totalWidth = Math.max((bounds.maxX - bounds.minX) * scale, 200);
  const totalHeight = Math.max((bounds.maxY - bounds.minY) * scale, 100);

  const colors = [
    'bg-blue-500/30 border-blue-500/50',
    'bg-green-500/30 border-green-500/50',
    'bg-purple-500/30 border-purple-500/50',
    'bg-orange-500/30 border-orange-500/50',
    'bg-pink-500/30 border-pink-500/50',
    'bg-cyan-500/30 border-cyan-500/50',
  ];

  const appColors = new Map<string, string>();
  session.windows.forEach((w) => {
    if (!appColors.has(w.app.bundleId)) {
      appColors.set(w.app.bundleId, colors[appColors.size % colors.length]);
    }
  });

  if (session.windows.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        No windows in this session
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center py-4">
      <div
        className="relative rounded-lg border bg-muted/30"
        style={{ width: totalWidth, height: totalHeight }}
      >
        {session.displayConfig.displays.map((d, idx) => (
          <div
            key={d.id}
            className="absolute rounded border border-dashed border-muted-foreground/30"
            style={{
              left: (d.bounds.x - bounds.minX) * scale,
              top: (d.bounds.y - bounds.minY) * scale,
              width: d.bounds.width * scale,
              height: d.bounds.height * scale,
            }}
          >
            <span className="absolute left-1 top-1 text-[8px] text-muted-foreground">
              Display {idx + 1}
            </span>
          </div>
        ))}
        {windows.map((w) => (
          <div
            key={w.id}
            className={`absolute rounded border ${appColors.get(w.app.bundleId)}`}
            style={{
              left: w.relX,
              top: w.relY,
              width: Math.max(w.relW, 4),
              height: Math.max(w.relH, 4),
            }}
            title={`${w.app.name}: ${w.title}`}
          />
        ))}
      </div>
    </div>
  );
}

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
