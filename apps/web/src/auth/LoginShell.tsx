import type { ReactNode } from "react";
import { Sea } from "@app/ui/components/animations/Sea";

const STARTING_YEAR = 2026;

export function LoginShell({ children }: { children: ReactNode }) {
  const currentDate = new Date();
  const copyRightYear =
    currentDate.getFullYear() === STARTING_YEAR
      ? STARTING_YEAR
      : STARTING_YEAR + " - " + currentDate.getFullYear();
  return (
    <div className="relative flex min-h-screen flex-col gap-6 overflow-hidden px-6 py-7 md:p-10">
      <Sea className="pointer-events-none absolute inset-x-0 bottom-0 h-80 w-full md:h-[34rem]" />

      {children}

      <footer
        className={
          "relative z-10 w-full h-fit flex flex-row items-end justify-between"
        }
      >
        <span className={"text-xs text-faint"}>
          © {copyRightYear}. Portus. - All rights reserved
        </span>
      </footer>
    </div>
  );
}
