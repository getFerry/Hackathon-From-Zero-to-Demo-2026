import { CheckCircle2Icon } from "lucide-react";
import { Alert } from "@app/ui/components/alert/Alert";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { useRunStatus } from "../matching/queries";
import { BUCKET_TEXT } from "./labels";

/** The run once it has started: progress while it matches, the three buckets when it is done. */
export function MatchRunPanel({ runId }: { runId: string }) {
  const { data: status, error } = useRunStatus(runId, 0);
  if (error) return <Alert tone="danger">This run is gone. Start the matching again.</Alert>;
  if (!status)
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  if (status.status === "failed") return <Alert tone="danger">The matching failed. {status.error}</Alert>;

  const percent = `${Math.round(status.progress * 100)}%`;
  if (status.status === "running")
    return (
      <div className="flex flex-col gap-2 py-2">
        <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
          <Spinner label="Matching" />
          Matching… {percent}
        </p>
        <div
          role="progressbar"
          aria-label="Matching progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(status.progress * 100)}
          className="h-1.5 overflow-hidden rounded-full bg-soft"
        >
          <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: percent }} />
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-3 py-2">
      <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
        <CheckCircle2Icon className="size-4 text-success" />
        Done
      </p>
      <ul className="grid grid-cols-3 gap-2">
        {(Object.keys(BUCKET_TEXT) as (keyof typeof BUCKET_TEXT)[]).map((bucket) => (
          <li key={bucket} className="rounded-card border border-line px-3 py-2">
            <span className="block text-[18px] font-semibold tabular-nums text-ink">{status.counts[bucket]}</span>
            <span className="text-[12px] text-subtle">{BUCKET_TEXT[bucket]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
