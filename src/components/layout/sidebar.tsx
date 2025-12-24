import { useState } from 'react';
import { Plus, Settings, Search, X, Keyboard } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { SettingsDialog } from '@/components/settings-dialog';
import { HotkeyOverviewDialog } from '@/components/hotkey-overview-dialog';

interface SidebarProps {
  children?: React.ReactNode;
  onCapture?: () => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onSelectSession?: (id: string) => void;
}

export function Sidebar({
  children,
  onCapture,
  searchQuery = '',
  onSearchChange,
  onSelectSession,
}: SidebarProps) {
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const query = onSearchChange ? searchQuery : localSearch;
  const setQuery = onSearchChange ?? setLocalSearch;

  return (
    <TooltipProvider>
      <aside className="flex h-full w-64 flex-col border-r border-sidebar-border bg-sidebar">
        <div className="flex h-12 items-center justify-between border-b border-sidebar-border px-3">
          <span className="text-sm font-semibold text-sidebar-foreground">Sessions</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="h-7 w-7" onClick={onCapture}>
                <Plus className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Capture Session</TooltipContent>
          </Tooltip>
        </div>

        <div className="px-2 pt-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search sessions..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-8 pl-8 pr-8 text-sm"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm hover:bg-muted p-0.5"
              >
                <X className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
            )}
          </div>
        </div>

        <ScrollArea className="flex-1 p-2">{children}</ScrollArea>

        <Separator />

        <div className="space-y-1 p-2">
          <HotkeyOverviewDialog onSelectSession={onSelectSession}>
            <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
              <Keyboard className="h-4 w-4" />
              Hotkeys
            </Button>
          </HotkeyOverviewDialog>
          <SettingsDialog>
            <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
              <Settings className="h-4 w-4" />
              Settings
            </Button>
          </SettingsDialog>
        </div>
      </aside>
    </TooltipProvider>
  );
}
