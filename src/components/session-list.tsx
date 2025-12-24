import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';

import type { SessionMeta } from '@/types';

interface SessionListProps {
  sessions: SessionMeta[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  onRename?: (id: string, newName: string) => void;
  onDelete?: (id: string) => void;
  searchQuery?: string;
}

export function SessionList({
  sessions,
  selectedId,
  onSelect,
  onRename,
  onDelete,
  searchQuery,
}: SessionListProps) {
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<SessionMeta | null>(null);
  const [newName, setNewName] = useState('');

  const handleRenameClick = (session: SessionMeta, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveSession(session);
    setNewName(session.name);
    setRenameDialogOpen(true);
  };

  const handleDeleteClick = (session: SessionMeta, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveSession(session);
    setDeleteDialogOpen(true);
  };

  const handleRenameConfirm = () => {
    if (activeSession && newName.trim()) {
      onRename?.(activeSession.id, newName.trim());
    }
    setRenameDialogOpen(false);
    setActiveSession(null);
  };

  const handleDeleteConfirm = () => {
    if (activeSession) {
      onDelete?.(activeSession.id);
    }
    setDeleteDialogOpen(false);
    setActiveSession(null);
  };

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground">
        {searchQuery ? (
          <p>No sessions match "{searchQuery}"</p>
        ) : (
          <p>No sessions saved</p>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-1">
        {sessions.map((session) => (
          <div
            key={session.id}
            onClick={() => onSelect?.(session.id)}
            className={`group flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-accent/50 ${
              selectedId === session.id ? 'bg-accent text-accent-foreground' : ''
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{session.name}</div>
              <div className="text-xs text-muted-foreground">
                {session.windowCount} windows · {formatDate(session.createdAt)}
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={(e) => handleRenameClick(session, e)}>
                  <Pencil className="h-4 w-4" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={(e) => handleDeleteClick(session, e)}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
      </div>

      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename Session</DialogTitle>
            <DialogDescription>Enter a new name for this session.</DialogDescription>
          </DialogHeader>
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Session name"
            onKeyDown={(e) => e.key === 'Enter' && handleRenameConfirm()}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRenameConfirm} disabled={!newName.trim()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Session</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{activeSession?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDeleteConfirm}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function formatDate(date: string | Date): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diff = now.getTime() - dateObj.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
