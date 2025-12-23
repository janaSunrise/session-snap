import { Plus, Settings } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';

interface SidebarProps {
  children?: React.ReactNode;
}

export function Sidebar({ children }: SidebarProps) {
  return (
    <TooltipProvider>
      <aside className="flex h-full w-64 flex-col border-r border-sidebar-border bg-sidebar">
        <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sidebar-foreground">SessionSnap</span>
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <Plus className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Capture Session</TooltipContent>
          </Tooltip>
        </div>

        <ScrollArea className="flex-1 px-3 py-2">{children}</ScrollArea>

        <Separator />

        <div className="p-3">
          <Button variant="ghost" className="w-full justify-start gap-2">
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </Button>
        </div>
      </aside>
    </TooltipProvider>
  );
}
