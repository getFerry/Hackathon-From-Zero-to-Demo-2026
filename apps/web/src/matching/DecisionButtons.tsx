import classNames from "@app/ui/classnames";
import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { DECISION_BUTTON_ACTIVE, DECISION_BUTTON_IDLE, DECISION_LABELS, DECISIONS } from "./labels";
import type { Decision } from "./queries";

const ICONS: Record<Decision, ReactNode> = {
  reject: <XIcon className="size-4" />,
  confirm: <CheckIcon className="size-4" />,
  new: <PlusIcon className="size-4" />,
};

interface DecisionButtonsProps {
  decision: Decision | null;
  /** Confirming needs a candidate. */
  canConfirm: boolean;
  busy: boolean;
  onDecide: (decision: Decision) => void;
  /** A second click on the chosen button takes the choice back. */
  onUndo: () => void;
}

export function DecisionButtons({ decision, canConfirm, busy, onDecide, onUndo }: DecisionButtonsProps) {
  return (
    <div className="flex gap-1.5">
      {DECISIONS.map((kind) => {
        const active = decision === kind;
        return (
          <button
            key={kind}
            type="button"
            aria-label={DECISION_LABELS[kind]}
            aria-pressed={active}
            title={DECISION_LABELS[kind]}
            disabled={busy || (kind === "confirm" && !canConfirm)}
            onClick={() => (active ? onUndo() : onDecide(kind))}
            className={classNames(
              "flex size-7 cursor-pointer items-center justify-center rounded-lg border outline-none",
              "focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40",
              active ? DECISION_BUTTON_ACTIVE[kind] : classNames("border-line bg-surface", DECISION_BUTTON_IDLE[kind]),
            )}
          >
            {ICONS[kind]}
          </button>
        );
      })}
    </div>
  );
}
