import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import { DECISION_LABELS } from "./labels";

export function ReviewLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-control border border-line bg-backdrop px-4 py-2.5 text-[12px] text-muted">
      <span className="flex items-center gap-1.5 text-danger">
        <XIcon className="size-3.5" /> {DECISION_LABELS.reject}
      </span>
      <span className="flex items-center gap-1.5 text-success">
        <CheckIcon className="size-3.5" /> {DECISION_LABELS.confirm}
      </span>
      <span className="flex items-center gap-1.5 text-accent-ink">
        <PlusIcon className="size-3.5" /> {DECISION_LABELS.new}
      </span>
      <span className="text-subtle">Gele cellen zijn het bekijken waard. Ga over een cel voor de waarde uit het oude ERP.</span>
    </div>
  );
}
