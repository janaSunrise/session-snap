import { useState } from 'react';
import { Keyboard, X } from 'lucide-react';
import { toast } from 'sonner';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSessionStore } from '@/stores/session-store';

interface HotkeyOverviewDialogProps {
  children: React.ReactNode;
  onSelectSession?: (id: string) => void;
}

export function HotkeyOverviewDialog({ children, onSelectSession }: HotkeyOverviewDialogProps) {
  const [open, setOpen] = useState(false);
  const sessions = useSessionStore((s) => s.sessions);
  const setHotkey = useSessionStore((s) => s.setHotkey);

  const sessionsWithHotkeys = sessions.filter((s) => s.hotkey);

  const handleRemoveHotkey = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await setHotkey(sessionId, undefined);
      toast.success('Hotkey removed');
    } catch (error) {
      console.error('Failed to remove hotkey:', error);
      toast.error('Failed to remove hotkey');
    }
  };

  const handleSelectSession = (sessionId: string) => {
    onSelectSession?.(sessionId);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>
            All configured session hotkeys. Press anywhere to restore instantly.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 space-y-2">
          {sessionsWithHotkeys.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <Keyboard className="mx-auto mb-3 h-8 w-8 opacity-50" />
              <p>No hotkeys configured</p>
              <p className="mt-1 text-xs">
                Open a session and click "Set Hotkey" to add one
              </p>
            </div>
          ) : (
            sessionsWithHotkeys.map((session) => (
              <div
                key={session.id}
                onClick={() => handleSelectSession(session.id)}
                className="flex cursor-pointer items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5 transition-colors hover:bg-muted/50"
              >
                <span className="text-sm font-medium">{session.name}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="font-mono text-xs">
                    {session.hotkey}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="h-6 w-6"
                    onClick={(e) => handleRemoveHotkey(session.id, e)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        {sessionsWithHotkeys.length > 0 && (
          <div className="mt-2 text-center text-xs text-muted-foreground">
            Click a session to view details
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
