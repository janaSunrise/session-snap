import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  onCapture?: () => void;
}

export function EmptyState({ onCapture }: EmptyStateProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="rounded-full bg-muted p-4">
        <Camera className="h-8 w-8 text-muted-foreground" />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">No Sessions Yet</h2>
        <p className="max-w-sm text-muted-foreground">
          Capture your first window layout to get started. Sessions save your window positions so
          you can restore them with one click.
        </p>
      </div>
      <Button onClick={onCapture} className="gap-2">
        <Camera className="h-4 w-4" />
        Capture First Session
      </Button>
    </div>
  );
}
