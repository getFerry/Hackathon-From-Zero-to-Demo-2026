import type { ReactNode } from "react";

export function PageTitle({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <header className="flex w-full flex-col gap-1.5">
      <div className="space-y-1.5">
        <h1 className="flex min-h-8 items-center text-[15px] font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-[12px] text-muted">{description}</p>}
      </div>
    </header>
  );
}
