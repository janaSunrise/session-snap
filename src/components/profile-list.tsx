import { useState, useMemo } from 'react';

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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

import {
  MoreHorizontal,
  Pencil,
  Trash2,
  ChevronRight,
  Keyboard,
  Play,
  AppWindow,
} from 'lucide-react';

import type { ProfileMeta, Category } from '@/types';

interface ProfileListProps {
  profiles: ProfileMeta[];
  categories: Category[];
  selectedId?: string;
  activeId?: string;
  onSelect?: (id: string) => void;
  onRename?: (id: string, newName: string) => void;
  onDelete?: (id: string) => void;
  onQuickSwitch?: (id: string) => void;
  searchQuery?: string;
}

export function ProfileList({
  profiles,
  categories,
  selectedId,
  activeId,
  onSelect,
  onRename,
  onDelete,
  onQuickSwitch,
  searchQuery,
}: ProfileListProps) {
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [activeProfile, setActiveProfile] = useState<ProfileMeta | null>(null);
  const [newName, setNewName] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());

  // Group profiles by category
  const profilesByCategory = useMemo(() => {
    const grouped = new Map<string, ProfileMeta[]>();

    // Initialize with all categories
    categories.forEach((cat) => {
      grouped.set(cat.id, []);
    });

    // Add uncategorized fallback
    if (!grouped.has('default')) {
      grouped.set('default', []);
    }

    // Group profiles
    profiles.forEach((profile) => {
      const categoryId = profile.categoryId || 'default';
      const existing = grouped.get(categoryId) || [];
      grouped.set(categoryId, [...existing, profile]);
    });

    return grouped;
  }, [profiles, categories]);

  const toggleCategory = (categoryId: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  const handleRenameClick = (profile: ProfileMeta, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveProfile(profile);
    setNewName(profile.name);
    setRenameDialogOpen(true);
  };

  const handleDeleteClick = (profile: ProfileMeta, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveProfile(profile);
    setDeleteDialogOpen(true);
  };

  const handleRenameConfirm = () => {
    if (activeProfile && newName.trim()) {
      onRename?.(activeProfile.id, newName.trim());
    }
    setRenameDialogOpen(false);
    setActiveProfile(null);
  };

  const handleDeleteConfirm = () => {
    if (activeProfile) {
      onDelete?.(activeProfile.id);
    }
    setDeleteDialogOpen(false);
    setActiveProfile(null);
  };

  if (profiles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground">
        {searchQuery ? <p>No profiles match "{searchQuery}"</p> : <p>No profiles saved</p>}
      </div>
    );
  }

  // Sort categories by order
  const sortedCategories = [...categories].sort((a, b) => a.order - b.order);

  return (
    <>
      <div className="flex flex-col gap-2">
        {sortedCategories.map((category) => {
          const categoryProfiles = profilesByCategory.get(category.id) || [];
          if (categoryProfiles.length === 0 && searchQuery) return null;

          const isCollapsed = collapsedCategories.has(category.id);

          return (
            <Collapsible
              key={category.id}
              open={!isCollapsed}
              onOpenChange={() => toggleCategory(category.id)}
            >
              <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent/30 hover:text-foreground">
                <ChevronRight
                  className={`h-3 w-3 transition-transform ${!isCollapsed ? 'rotate-90' : ''}`}
                />
                <span
                  className={`h-2 w-2 rounded-full ${category.color || 'bg-gray-400'}`}
                />
                <span className="flex-1 text-left">{category.name}</span>
                <span className="text-[10px] opacity-60">{categoryProfiles.length}</span>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="ml-2 flex flex-col gap-0.5 border-l border-border/50 pl-2">
                  {categoryProfiles.map((profile) => (
                    <ProfileItem
                      key={profile.id}
                      profile={profile}
                      isSelected={selectedId === profile.id}
                      isActive={activeId === profile.id}
                      onSelect={() => onSelect?.(profile.id)}
                      onRename={(e) => handleRenameClick(profile, e)}
                      onDelete={(e) => handleDeleteClick(profile, e)}
                      onQuickSwitch={() => onQuickSwitch?.(profile.id)}
                    />
                  ))}
                </div>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </div>

      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename Profile</DialogTitle>
            <DialogDescription>Enter a new name for this profile.</DialogDescription>
          </DialogHeader>
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Profile name"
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
            <AlertDialogTitle>Delete Profile</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{activeProfile?.name}"? This action cannot be undone.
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

interface ProfileItemProps {
  profile: ProfileMeta;
  isSelected: boolean;
  isActive: boolean;
  onSelect: () => void;
  onRename: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
  onQuickSwitch: () => void;
}

function ProfileItem({
  profile,
  isSelected,
  isActive,
  onSelect,
  onRename,
  onDelete,
  onQuickSwitch,
}: ProfileItemProps) {
  return (
    <div
      onClick={onSelect}
      className={`group flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-accent/50 ${
        isSelected ? 'bg-accent text-accent-foreground' : ''
      } ${isActive ? 'ring-1 ring-primary/50' : ''}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium">{profile.name}</span>
          {isActive && (
            <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[9px] font-medium text-primary">
              Active
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-0.5">
            <AppWindow className="h-3 w-3" />
            {profile.windowCount}
          </span>
          {profile.hotkey && (
            <span className="flex items-center gap-0.5">
              <Keyboard className="h-3 w-3" />
              {formatHotkey(profile.hotkey)}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
        <Button
          variant="ghost"
          size="icon-sm"
          className="h-6 w-6"
          onClick={(e) => {
            e.stopPropagation();
            onQuickSwitch();
          }}
          title="Quick switch"
        >
          <Play className="h-3 w-3" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-6 w-6 shrink-0 data-[state=open]:opacity-100"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onRename}>
              <Pencil className="h-4 w-4" />
              Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onDelete}>
              <Trash2 className="h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

function formatHotkey(hotkey: string): string {
  return hotkey
    .replace('CmdOrCtrl', '⌘')
    .replace('Shift', '⇧')
    .replace('Alt', '⌥')
    .replace('Ctrl', '⌃')
    .replace(/\+/g, '');
}
