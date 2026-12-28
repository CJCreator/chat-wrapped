import type { ReactNode } from 'react';

/** The bar every screen after the landing page shares, so moving between them never shifts it. */
export function TopBar({ children }: { children: ReactNode }) {
  return (
    <header data-topbar className="sticky top-0 z-bar border-b border-line bg-canvas pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-page items-center justify-between gap-2 pl-1 pr-4 sm:pl-5 sm:pr-8 lg:h-16">{children}</div>
    </header>
  );
}
