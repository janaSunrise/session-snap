import { Sidebar } from './sidebar';

interface LayoutProps {
  sidebar?: React.ReactNode;
  children: React.ReactNode;
  onCapture?: () => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onSelectProfile?: (id: string) => void;
}

export function Layout({
  sidebar,
  children,
  onCapture,
  searchQuery,
  onSearchChange,
  onSelectProfile,
}: LayoutProps) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <Sidebar
        onCapture={onCapture}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        onSelectProfile={onSelectProfile}
      >
        {sidebar}
      </Sidebar>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
