import { BaseButton } from "@app/ui/components/button/BaseButton";
import { DownloadIcon } from "lucide-react";
import { exportUrl } from "./queries";

export function ExportLinks({ runId }: { runId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <BaseButton asChild variant="secondary" size="sm" iconLeft={<DownloadIcon />}>
        <a href={exportUrl(runId, "crosswalk")} download>
          Koppeltabel
        </a>
      </BaseButton>
      <BaseButton asChild variant="secondary" size="sm" iconLeft={<DownloadIcon />}>
        <a href={exportUrl(runId, "new_items")} download>
          Nieuwe artikelen
        </a>
      </BaseButton>
    </div>
  );
}
