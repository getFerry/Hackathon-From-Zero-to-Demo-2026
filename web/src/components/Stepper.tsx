import classNames from "../utils/classnames";

export type StepName = "upload" | "mapping" | "results";

const STEPS: StepName[] = ["upload", "mapping", "results"];
const STEP_LABELS: Record<StepName, string> = { upload: "Bestanden", mapping: "Kolommen", results: "Resultaten" };

export function Stepper({ current }: { current: StepName }) {
  return (
    <ol className="flex items-center gap-4 text-sm">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={step === current ? "step" : undefined}
          className={classNames("flex items-center gap-2", step === current ? "font-semibold text-ink" : "text-ink-faint")}>
          <span className={classNames("flex size-6 items-center justify-center rounded-full text-xs",
            step === current ? "bg-accent text-white" : "bg-edge")}>{i + 1}</span>
          {STEP_LABELS[step]}
        </li>
      ))}
    </ol>
  );
}
