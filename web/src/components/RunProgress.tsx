import type { RunStatus } from "../model";
import { formatPercent } from "../utils/format";

export function RunProgress({ status }: { status: RunStatus }) {
  if (status.status === "failed") {
    return <p role="alert" className="rounded-xl bg-bad-soft p-4 text-sm text-bad">De matching is mislukt.</p>;
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-edge bg-surface p-4">
      <p className="text-sm font-medium">Bezig met matchen… {formatPercent(status.progress)}</p>
      <div className="h-2 overflow-hidden rounded-full bg-edge">
        <div className="h-full rounded-full bg-accent" style={{ width: formatPercent(status.progress) }} />
      </div>
    </div>
  );
}
