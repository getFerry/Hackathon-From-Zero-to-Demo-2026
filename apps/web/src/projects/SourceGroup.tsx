import { ChevronDownIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import classNames from "@app/ui/classnames";
import { groupLine, SIDE_LABEL, type SourceDto, type SourceSide } from "./sources";

interface SourceGroupProps {
  side: SourceSide;
  icon: LucideIcon;
  sources: SourceDto[];
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export function SourceGroup({ side, icon: Icon, sources, open, onToggle, children }: SourceGroupProps) {
  const empty = sources.length === 0;
  return (
    <li className="mb-1 flex flex-col gap-1 rounded-xl">
      <div
        onClick={empty ? undefined : onToggle}
        className={classNames(
          "flex h-8 items-center rounded-xl pr-3",
          empty ? "border border-dashed border-edge-strong pr-1" : "cursor-pointer bg-backdrop text-ink",
        )}
      >
        <div className="flex w-12 items-center justify-center">
          {!empty && (
            <ChevronDownIcon className={classNames("size-4", !open && "-rotate-90 transition-transform duration-100")} />
          )}
        </div>
        <h2 className="flex min-w-0 flex-1 flex-row items-center gap-1.5">
          <Icon className={classNames("size-4", empty && "text-faint")} />
          <span className={classNames("min-w-0 text-[13px] font-medium", empty && "text-subtle")}>
            {SIDE_LABEL[side]}
          </span>
          <span className="text-[12px] font-normal text-subtle lowercase">· {groupLine(sources)}</span>
        </h2>
      </div>
      {!empty && open && <div className="flex flex-col gap-1">{children}</div>}
    </li>
  );
}
