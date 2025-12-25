import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

interface TransitionOverlayProps {
  isVisible: boolean;
  profileName?: string;
  onComplete?: () => void;
}

export function TransitionOverlay({ isVisible, profileName, onComplete }: TransitionOverlayProps) {
  const [show, setShow] = useState(false);
  const [fadeIn, setFadeIn] = useState(false);

  useEffect(() => {
    if (isVisible) {
      setShow(true);
      // Small delay before fade in
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFadeIn(true);
        });
      });
    } else {
      setFadeIn(false);
      // Wait for fade out animation before hiding
      const timer = setTimeout(() => {
        setShow(false);
        onComplete?.();
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isVisible, onComplete]);

  if (!show) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/95 backdrop-blur-sm transition-opacity duration-200 ${
        fadeIn ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        className={`flex flex-col items-center gap-4 transition-all duration-300 ${
          fadeIn ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
        }`}
      >
        <div className="relative">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
        <div className="text-center">
          <div className="text-lg font-medium">Switching Profile</div>
          {profileName && (
            <div className="mt-1 text-sm text-muted-foreground">"{profileName}"</div>
          )}
        </div>
      </div>
    </div>
  );
}
