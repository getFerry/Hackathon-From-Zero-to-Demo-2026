import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import { SIDE_LABEL, type SourceDto } from "./sources";

const describe = (s: SourceDto) =>
  `${SIDE_LABEL[s.side]} · ${s.rows.toLocaleString("en")} rows · ${s.encoding}${s.delimiter ? ` · delimiter "${s.delimiter}"` : ""}`;


export function ProfileStep({ sources }: { sources: SourceDto[] }) {
  return (
    <ul aria-live="polite" className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto">
      {sources.map((source) => (
        <li key={source.id} className="flex items-center gap-3 rounded-card border border-line px-4 py-2.5 text-[12px]">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate font-medium text-ink">{source.filename}</span>
            <span className="text-subtle">{describe(source)}</span>
          </span>
          {source.to_check > 0 ? (
            <span className="flex shrink-0 items-center gap-1.5 text-warn">
              <CircleAlertIcon aria-hidden="true" className="size-4" />
              {source.to_check} rows to check
            </span>
          ) : (
            <span className="flex shrink-0 items-center gap-1.5 text-accent">
              <CircleCheckIcon aria-hidden="true" className="size-4" />
              Read
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
