import Chip from "@app/ui/components/chip/Chip";
import { DECISION_LABELS, DECISION_TONE } from "./labels";
import type { Decision } from "./queries";

export function DecisionChip({ decision }: { decision: Decision }) {
  return (
    <Chip tone={DECISION_TONE[decision]} dot>
      {DECISION_LABELS[decision]}
    </Chip>
  );
}
