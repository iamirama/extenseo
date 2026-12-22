"use client";

export function Header() {
  return (
    <header className="border-b sticky top-0 z-50 bg-background/80 backdrop-blur">
      <div className="flex items-center justify-between px-6 py-3">
        <span className="font-bold text-xl tracking-tight">ScopeSEO</span>
        <span className="text-xs text-muted-foreground">Phase 1 MVP — Static HTML Audit</span>
      </div>
    </header>
  );
}
