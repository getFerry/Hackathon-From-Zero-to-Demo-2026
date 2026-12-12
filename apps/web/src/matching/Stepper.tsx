import Chip, { type ChipTone } from "@app/ui/components/chip/Chip";
import { ChevronRightIcon } from "lucide-react";
import { STEPS, STEP_LABELS, type Step } from "./labels";

type StepState = "done" | "current" | "todo";
const STATE_TONE: Record<StepState, ChipTone> = { done: "success", current: "accent", todo: "muted" };

export function Stepper({ current }: { current: Step }) {
  const currentIndex = STEPS.indexOf(current);
  const stateOf = (index: number): StepState => (index < currentIndex ? "done" : index === currentIndex ? "current" : "todo");
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Stappen">
      {STEPS.map((step, index) => (
        <li key={step} aria-current={step === current ? "step" : undefined} className="flex items-center gap-2">
          <Chip tone={STATE_TONE[stateOf(index)]}>
            {index + 1}. {STEP_LABELS[step]}
          </Chip>
          {index < STEPS.length - 1 && <ChevronRightIcon className="size-3.5 text-faint" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}
