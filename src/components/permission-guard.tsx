import { useEffect, useState } from 'react';
import { Shield, ShieldAlert, ExternalLink, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  checkAccessibilityPermission,
  requestAccessibilityPermission,
  openAccessibilitySettings,
} from '@/lib/tauri-commands';

interface PermissionGuardProps {
  children: React.ReactNode;
}

export function PermissionGuard({ children }: PermissionGuardProps) {
  const [isGranted, setIsGranted] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  const checkPermission = async () => {
    setIsChecking(true);
    try {
      const status = await checkAccessibilityPermission();
      setIsGranted(status.is_granted);
    } catch (error) {
      console.error('Failed to check permission:', error);
      setIsGranted(false);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    checkPermission();

    // Poll for permission changes every 2 seconds when not granted
    const interval = setInterval(() => {
      if (!isGranted) {
        checkPermission();
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [isGranted]);

  const handleRequestPermission = async () => {
    try {
      await requestAccessibilityPermission();
  
      // Wait a bit then recheck
      setTimeout(checkPermission, 500);
    } catch (error) {
      console.error('Failed to request permission:', error);
    }
  };

  const handleOpenSettings = async () => {
    try {
      await openAccessibilitySettings();
    } catch (error) {
      console.error('Failed to open settings:', error);
    }
  };

  if (isChecking && isGranted === null) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-muted-foreground">
          <RefreshCw className="h-5 w-5 animate-spin" />
          <span>Checking permissions...</span>
        </div>
      </div>
    );
  }

  if (!isGranted) {
    return (
      <div className="flex h-screen items-center justify-center bg-background p-8">
        <Card className="max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
              <ShieldAlert className="h-8 w-8 text-destructive" />
            </div>
            <CardTitle>Accessibility Permission Required</CardTitle>
            <CardDescription>
              SessionSnap needs accessibility permissions to capture and restore window layouts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg bg-muted p-4 text-sm">
              <p className="font-medium">Why is this needed?</p>
              <ul className="mt-2 list-inside list-disc space-y-1 text-muted-foreground">
                <li>Read window positions and sizes</li>
                <li>Move and resize windows</li>
                <li>Detect running applications</li>
              </ul>
            </div>

            <div className="space-y-2">
              <Button onClick={handleRequestPermission} className="w-full gap-2">
                <Shield className="h-4 w-4" />
                Grant Permission
              </Button>
              <Button variant="outline" onClick={handleOpenSettings} className="w-full gap-2">
                <ExternalLink className="h-4 w-4" />
                Open System Settings
              </Button>
            </div>

            <p className="text-center text-xs text-muted-foreground">
              After granting permission, you may need to restart SessionSnap.
            </p>

            <Button
              variant="ghost"
              size="sm"
              onClick={checkPermission}
              disabled={isChecking}
              className="w-full gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} />
              Check Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
