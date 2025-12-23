import { Plus, Settings } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';

interface SidebarProps {
  children?: React.ReactNode;
  onCapture?: () => void;
}

export function Sidebar({ children, onCapture }: SidebarProps) {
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

        <ScrollArea className="flex-1 p-2">{children}</ScrollArea>

        <Separator />

        <div className="p-2">
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
            <Settings className="h-4 w-4" />
            Settings
          </Button>
        </div>
      </aside>
    </TooltipProvider>
  );
}
