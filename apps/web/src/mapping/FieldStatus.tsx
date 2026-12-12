import Tooltip from "@app/ui/components/tooltip/Tooltip";
import classNames from "@app/ui/classnames";
import type { ReactNode } from "react";
import { FIELD_REQUIRED } from "./labels";
import type { FieldRowData } from "./rows";

function StatusLine({ dot, children }: { dot: string; children: ReactNode }) {
  return (
    <p className="flex min-w-0 items-center gap-2 text-[12px] text-subtle">
      <span aria-hidden className={classNames("size-1.5 shrink-0 rounded-full", dot)} />
      <span className="truncate">{children}</span>
    </p>
  );
}

export function FieldStatus({ row, samples }: { row: FieldRowData; samples: readonly string[] }) {
  if (row.state === "absent") return <StatusLine dot="bg-edge-strong">This file has no such column</StatusLine>;
  if (row.state === "open")
    return FIELD_REQUIRED[row.field] ? (
      <StatusLine dot="bg-warn">Required: choose a column</StatusLine>
    ) : (
      <StatusLine dot="bg-edge-strong">No column yet</StatusLine>
    );
  const sure = row.state === "confirmed";
  return (
    <Tooltip
      content={
        <>
          <span className="block">{sure ? "Chosen by you" : "Suggested from the column name"}</span>
          {samples.length > 0 && <span className="mt-1 block font-mono opacity-70">{samples.join(" · ")}</span>}
        </>
      }
    >
      <span className="min-w-0">
        <StatusLine dot={sure ? "bg-success" : "bg-warn"}>{sure ? "Approved" : "Check this suggestion"}</StatusLine>
      </span>
    </Tooltip>
  );
}
