import { Alert } from "@app/ui/components/alert/Alert";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { formatPercent } from "./format";
import type { RunStatus } from "./queries";

export function RunProgress({ status }: { status: RunStatus }) {
  if (status.status === "failed") {
    return <Alert tone="danger">De matching is mislukt. {status.error}</Alert>;
  }
  return (
    <div className="flex flex-col items-center gap-4 rounded-3xl border border-line bg-surface px-6 py-12">
      <Spinner label="Bezig met matchen" />
      <div className="flex w-full max-w-sm flex-col gap-2">
        <p className="text-center text-[13px] font-medium text-ink">Bezig met matchen… {formatPercent(status.progress)}</p>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(status.progress * 100)}
          className="h-1.5 overflow-hidden rounded-full bg-edge"
        >
          <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: formatPercent(status.progress) }} />
        </div>
      </div>
    </div>
  );
}
