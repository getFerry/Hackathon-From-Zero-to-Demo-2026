import type { ReactNode } from "react";

export function AppShell({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  return (
    <div className="group/shell flex h-dvh w-full flex-row overflow-hidden md:bg-backdrop md:p-2">
      {sidebar}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto md:rounded-3xl md:border md:border-line md:bg-surface md:shadow-xs">
          {children}
        </div>
      </div>
    </div>
  );
}
