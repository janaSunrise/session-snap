import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Replace, GitMerge, PlusSquare, Loader2 } from 'lucide-react';
import type { SwitchMode } from '@/types';

interface SwitchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profileName: string;
  onSwitch: (mode: SwitchMode) => void;
  isSwitching?: boolean;
}

interface SwitchModeOption {
  id: SwitchMode;
  name: string;
  description: string;
  icon: React.ElementType;
}

const switchModes: SwitchModeOption[] = [
  {
    id: 'replace',
    name: 'Replace',
    description: 'Close other apps and restore this profile',
    icon: Replace,
  },
  {
    id: 'merge',
    name: 'Merge',
    description: 'Add profile windows to current workspace',
    icon: GitMerge,
  },
  {
    id: 'add',
    name: 'Add to New Space',
    description: 'Open profile in a new virtual desktop',
    icon: PlusSquare,
  },
];

export function SwitchDialog({
  open,
  onOpenChange,
  profileName,
  onSwitch,
  isSwitching,
}: SwitchDialogProps) {
  const [selectedMode, setSelectedMode] = useState<SwitchMode>('merge');

  const handleSwitch = () => {
    onSwitch(selectedMode);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Switch to "{profileName}"</DialogTitle>
          <DialogDescription>How would you like to switch to this profile?</DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 py-4">
          {switchModes.map((mode) => {
            const Icon = mode.icon;
            const isSelected = selectedMode === mode.id;

            return (
              <button
                key={mode.id}
                onClick={() => setSelectedMode(mode.id)}
                disabled={isSwitching}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-all hover:bg-accent/50 ${
                  isSelected
                    ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                    : 'border-border'
                } ${isSwitching ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
              >
                <div
                  className={`mt-0.5 rounded-md p-1.5 ${
                    isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium">{mode.name}</div>
                  <div className="text-xs text-muted-foreground">{mode.description}</div>
                </div>
                <div
                  className={`mt-1 h-4 w-4 rounded-full border-2 transition-all ${
                    isSelected ? 'border-primary bg-primary' : 'border-muted-foreground/30'
                  }`}
                >
                  {isSelected && (
                    <div className="flex h-full w-full items-center justify-center">
                      <div className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSwitching}>
            Cancel
          </Button>
          <Button onClick={handleSwitch} disabled={isSwitching}>
            {isSwitching ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Switching...
              </>
            ) : (
              'Switch'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
