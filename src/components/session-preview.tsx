import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Monitor, Clock, AppWindow } from 'lucide-react';
import type { Session } from '@/types';

interface SessionPreviewProps {
  session: Session;
}

export function SessionPreview({ session }: SessionPreviewProps) {
  const uniqueApps = useMemo(() => {
    const apps = new Map<string, { name: string; count: number }>();
    session.windows.forEach((w) => {
      const existing = apps.get(w.app.bundleId);
      if (existing) {
        existing.count++;
      } else {
        apps.set(w.app.bundleId, { name: w.app.name, count: 1 });
      }
    });
    return Array.from(apps.values()).sort((a, b) => b.count - a.count);
  }, [session.windows]);

  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-xl font-semibold">{session.name}</h1>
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
                <div key={window.id} className="flex items-center gap-2 py-1">
                  <span className="w-5 text-xs text-muted-foreground">{idx + 1}</span>
                  <span className="min-w-[80px] text-sm font-medium">{window.app.name}</span>
                  <Separator orientation="vertical" className="h-4" />
                  <span className="flex-1 truncate text-sm text-muted-foreground">
                    {window.title || 'Untitled'}
                  </span>
                  <span className="text-xs text-muted-foreground">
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
