import type { ProjectDto } from "@app/dto";
import Chip, { type ChipTone } from "@app/ui/components/chip/Chip";

const TONE: Record<ProjectDto["status"], ChipTone> = { draft: "neutral", active: "success", archived: "muted" };
const LABEL: Record<ProjectDto["status"], string> = { draft: "Draft", active: "Active", archived: "Archived" };

export function StatusPill({ status }: { status: ProjectDto["status"] }) {
  return (
    <Chip tone={TONE[status]} dot>
      {LABEL[status]}
    </Chip>
  );
}
