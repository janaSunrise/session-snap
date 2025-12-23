import { Sidebar } from './sidebar';

interface LayoutProps {
  sidebar?: React.ReactNode;
  children: React.ReactNode;
}

export function Layout({ sidebar, children }: LayoutProps) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <Sidebar>{sidebar}</Sidebar>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
