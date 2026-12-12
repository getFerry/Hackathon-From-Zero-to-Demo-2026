import { DownloadIcon } from "lucide-react";
import { exportUrl } from "../model";

const LINK_CLASSES =
  "inline-flex items-center gap-2 rounded-lg border border-edge-strong bg-surface px-3 py-2 text-sm font-medium hover:bg-surface-muted";

export function ExportLinks({ runId }: { runId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <a href={exportUrl(runId, "crosswalk")} download className={LINK_CLASSES}>
        <DownloadIcon className="size-4" /> Koppeltabel
      </a>
      <a href={exportUrl(runId, "new_items")} download className={LINK_CLASSES}>
        <DownloadIcon className="size-4" /> Nieuwe artikelen
      </a>
    </div>
  );
}
