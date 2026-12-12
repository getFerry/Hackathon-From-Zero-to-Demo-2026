import Tooltip from "@app/ui/components/tooltip/Tooltip";
import classNames from "@app/ui/classnames";
import type { ReactNode } from "react";
import { CONFIDENCE_DOT, CONFIDENCE_LABEL, confidenceOf } from "./labels";
import type { ColumnRowData } from "./rows";

function StatusLine({ dot, children }: { dot: string; children: ReactNode }) {
  return (
    <p className="flex min-w-0 items-center gap-2 text-[12px] text-subtle">
      <span aria-hidden className={classNames("size-1.5 shrink-0 rounded-full", dot)} />
      <span className="truncate">{children}</span>
    </p>
  );
}

export function FieldStatus({ row, samples }: { row: ColumnRowData; samples: readonly string[] }) {
  if (row.state === "absent") return <StatusLine dot="bg-edge-strong">Fills no field</StatusLine>;
  if (row.state === "open") return <StatusLine dot="bg-edge-strong">No field yet</StatusLine>;
  const level = row.score === null ? null : confidenceOf(row.score);
  return (
    <Tooltip
      content={
        <>
          <span className="block">
            {level ? `Suggested by the automatic mapping (${Math.round(row.score! * 100)}%)` : "Chosen by you"}
          </span>
          {samples.length > 0 && <span className="mt-1 block font-mono opacity-70">{samples.join(" · ")}</span>}
        </>
      }
    >
      <span className="min-w-0">
        <StatusLine dot={level ? CONFIDENCE_DOT[level] : "bg-success"}>
          {level ? CONFIDENCE_LABEL[level] : "Approved"}
        </StatusLine>
      </span>
    </Tooltip>
  );
}
