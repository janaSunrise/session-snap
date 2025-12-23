import { Sidebar } from './sidebar';

interface LayoutProps {
  sidebar?: React.ReactNode;
  children: React.ReactNode;
  onCapture?: () => void;
}

export function Layout({ sidebar, children, onCapture }: LayoutProps) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <Sidebar onCapture={onCapture}>{sidebar}</Sidebar>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
