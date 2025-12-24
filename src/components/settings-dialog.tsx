import { useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useSessionStore } from '@/stores/session-store';
import { cn } from '@/lib/utils';

interface SettingsDialogProps {
  children: React.ReactNode;
}

export function SettingsDialog({ children }: SettingsDialogProps) {
  const [open, setOpen] = useState(false);
  const settings = useSessionStore((s) => s.settings);
  const updateSettings = useSessionStore((s) => s.updateSettings);

  const themes = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ] as const;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Customize your SessionSnap experience.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Theme Selection */}
          <div className="space-y-2">
            <Label>Theme</Label>
            <div className="grid grid-cols-3 gap-2">
              {themes.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => updateSettings({ theme: value })}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-lg border p-3 transition-colors',
                    settings.theme === value
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:bg-muted'
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-xs">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Behavior Settings */}
          <div className="space-y-3">
            <Label>Behavior</Label>
            <div className="space-y-3">
              <SettingToggle
                label="Launch at login"
                description="Start SessionSnap when you log in"
                checked={settings.launchAtLogin}
                onChange={(checked) => updateSettings({ launchAtLogin: checked })}
              />
              <SettingToggle
                label="Show in Dock"
                description="Display app icon in the Dock"
                checked={settings.showInDock}
                onChange={(checked) => updateSettings({ showInDock: checked })}
              />
              <SettingToggle
                label="Show in Menu Bar"
                description="Display tray icon in the menu bar"
                checked={settings.showInMenuBar}
                onChange={(checked) => updateSettings({ showInMenuBar: checked })}
              />
            </div>
          </div>

          <Separator />

          {/* Restore Defaults */}
          <div className="space-y-3">
            <Label>Default Restore Options</Label>
            <div className="space-y-3">
              <SettingToggle
                label="Auto-launch missing apps"
                description="Automatically launch apps that aren't running"
                checked={settings.defaultRestoreOptions.launchMissingApps}
                onChange={(checked) =>
                  updateSettings({
                    defaultRestoreOptions: {
                      ...settings.defaultRestoreOptions,
                      launchMissingApps: checked,
                    },
                  })
                }
              />
            </div>
          </div>
        </div>

        <div className="mt-4 border-t pt-4">
          <p className="text-center text-xs text-muted-foreground">SessionSnap v0.1.0</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface SettingToggleProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

function SettingToggle({ label, description, checked, onChange, disabled }: SettingToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-0.5">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <Button
        variant={checked ? 'default' : 'outline'}
        size="sm"
        onClick={() => onChange(!checked)}
        disabled={disabled}
        className="h-7 px-3"
      >
        {checked ? 'On' : 'Off'}
      </Button>
    </div>
  );
}
