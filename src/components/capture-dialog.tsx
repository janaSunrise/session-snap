import { useState, useMemo } from 'react';
import { Camera, Loader2, ChevronDown, ChevronUp, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { captureSession, type CapturedSession, type WindowInfo } from '@/lib/tauri-commands';
import { useSessionStore } from '@/stores/session-store';
import type { Session, CapturedWindow, Display } from '@/types';

interface CaptureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function generateId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function mapWindow(w: WindowInfo): CapturedWindow {
  return {
    id: w.id,
    app: {
      bundleId: w.app.bundle_id,
      name: w.app.name,
      path: w.app.path,
    },
    title: w.title,
    bounds: w.bounds,
    displayId: String(w.display_id),
    isMinimized: w.is_minimized,
    isFullscreen: w.is_fullscreen,
  };
}

function mapDisplays(captured: CapturedSession): Display[] {
  return captured.displays.map((d) => ({
    id: String(d.id),
    name: d.name,
    bounds: d.bounds,
    scaleFactor: d.scale_factor,
    isPrimary: d.is_primary,
  }));
}

export function CaptureDialog({ open, onOpenChange }: CaptureDialogProps) {
  const [name, setName] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const [preview, setPreview] = useState<CapturedSession | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState(false);
  const addSession = useSessionStore((s) => s.addSession);

  const selectedCount = selectedIds.size;
  const totalCount = preview?.windows.length ?? 0;

  const uniqueApps = useMemo(() => {
    if (!preview) return [];
    const apps = new Map<string, string>();
    preview.windows.forEach((w) => {
      if (selectedIds.has(w.id) && !apps.has(w.app.bundle_id)) {
        apps.set(w.app.bundle_id, w.app.name);
      }
    });
    return Array.from(apps.values());
  }, [preview, selectedIds]);

  const handleCapture = async () => {
    setIsCapturing(true);
    try {
      const captured = await captureSession();
      setPreview(captured);
      setSelectedIds(new Set(captured.windows.map((w) => w.id)));
      if (!name) {
        setName(`Session ${new Date().toLocaleDateString()}`);
      }
    } catch (error) {
      console.error('Failed to capture session:', error);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleToggleWindow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (preview) {
      setSelectedIds(new Set(preview.windows.map((w) => w.id)));
    }
  };

  const handleSelectNone = () => {
    setSelectedIds(new Set());
  };

  const handleSave = async () => {
    if (!preview || !name.trim() || selectedCount === 0) return;

    const windows = preview.windows.filter((w) => selectedIds.has(w.id)).map(mapWindow);
    const displays = mapDisplays(preview);
    const now = new Date().toISOString();

    const session: Session = {
      id: generateId(),
      name: name.trim(),
      createdAt: now,
      updatedAt: now,
      windows,
      displayConfig: {
        displays,
        arrangement: displays.length === 1 ? 'single' : 'horizontal',
      },
    };

    await addSession(session);
    handleClose();
  };

  const handleClose = () => {
    setName('');
    setPreview(null);
    setSelectedIds(new Set());
    setExpanded(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="flex max-h-[85vh] flex-col overflow-hidden sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Capture Session</DialogTitle>
          <DialogDescription>
            Save your current window layout as a session you can restore later.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
          <div className="space-y-2">
            <Label htmlFor="session-name">Session Name</Label>
            <Input
              id="session-name"
              placeholder="e.g., Work, Development"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {!preview ? (
            <Button onClick={handleCapture} disabled={isCapturing} className="w-full gap-2">
              {isCapturing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Capturing...
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" />
                  Capture Windows
                </>
              )}
            </Button>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border bg-muted/50">
              <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                className="flex shrink-0 items-center justify-between gap-3 p-3 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">Captured Layout</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {selectedCount} of {totalCount} windows selected
                  </div>
                  {!expanded && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {uniqueApps.slice(0, 5).map((appName) => (
                        <span key={appName} className="rounded bg-background px-2 py-0.5 text-xs">
                          {appName}
                        </span>
                      ))}
                      {uniqueApps.length > 5 && (
                        <span className="rounded bg-background px-2 py-0.5 text-xs text-muted-foreground">
                          +{uniqueApps.length - 5} more
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {expanded ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </button>

              {expanded && (
                <div className="border-t">
                  <div className="flex items-center justify-between border-b px-3 py-2">
                    <span className="text-xs text-muted-foreground">Select windows to include</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleSelectAll}
                        className="text-xs text-primary hover:underline"
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={handleSelectNone}
                        className="text-xs text-primary hover:underline"
                      >
                        None
                      </button>
                    </div>
                  </div>
                  <div className="max-h-50 overflow-y-auto p-2">
                    {preview.windows.map((window) => (
                      <button
                        key={window.id}
                        type="button"
                        onClick={() => handleToggleWindow(window.id)}
                        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-background ${
                          selectedIds.has(window.id) ? '' : 'opacity-50'
                        }`}
                      >
                        <div
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            selectedIds.has(window.id)
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-muted-foreground/30'
                          }`}
                        >
                          {selectedIds.has(window.id) && <Check className="h-3 w-3" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{window.app.name}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {window.title || 'Untitled'}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!preview || !name.trim() || selectedCount === 0}>
            Save Session
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
