import { DECISION_LABELS } from "../labels";
import type { Decision } from "../model";
import classNames from "../utils/classnames";

const CHIP_CLASSES: Record<Decision, string> = {
  confirm: "bg-good-soft text-good",
  reject: "bg-bad-soft text-bad",
  new: "bg-accent-soft text-accent",
};

export function DecisionChip({ decision }: { decision: Decision }) {
  return (
    <span className={classNames("rounded-full px-2 py-0.5 text-xs font-medium", CHIP_CLASSES[decision])}>
      {DECISION_LABELS[decision]}
    </span>
  );
}
