import { Card, CardContent } from '@/components/ui/card';
import { Clock, Monitor } from 'lucide-react';

interface Session {
  id: string;
  name: string;
  windowCount: number;
  createdAt: Date;
}

interface SessionListProps {
  sessions: Session[];
  selectedId?: string;
  onSelect?: (id: string) => void;
}

export function SessionList({ sessions, selectedId, onSelect }: SessionListProps) {
  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground">
        <p>No sessions saved</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {sessions.map((session) => (
        <Card
          key={session.id}
          className={`cursor-pointer transition-colors hover:bg-accent/50 ${
            selectedId === session.id ? 'border-primary bg-accent/30' : ''
          }`}
          onClick={() => onSelect?.(session.id)}
        >
          <CardContent className="p-3">
            <div className="font-medium">{session.name}</div>
            <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Monitor className="h-3 w-3" />
                {session.windowCount} windows
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatDate(session.createdAt)}
              </span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function formatDate(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString();
}
