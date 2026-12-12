import type { ReactNode } from "react";
import { CheckIcon } from "lucide-react";
import classNames from "../../classnames";

export interface IStep {
  id: string;
  title: string;
  description: string;
  icon: ReactNode;
}

interface IStepItemProps {
  step: IStep;
  isActive: boolean;
  isFinished: boolean;
  isLast: boolean;
}

const StepItem: React.FC<IStepItemProps> = ({ step, isActive, isFinished, isLast }) => (
  <div className={"relative flex gap-3 pb-7 last:pb-0 transition-[colors]"}>
    {!isLast && (
      <div
        className={classNames(
          "absolute left-3.5 top-7 bottom-0 w-0.5 -ml-px",
          isFinished ? "bg-success " : "bg-edge-strong",
        )}
      />
    )}
    <div
      className={classNames(
        "relative h-7 w-7 shrink-0 rounded-full flex items-center justify-center",
        isFinished ? "bg-success text-white" : isActive ? "bg-accent text-on-accent" : "bg-edge-strong text-white",
      )}
    >
      {isFinished ? <CheckIcon /> : step.icon}
    </div>
    <div className={"flex flex-col"}>
      <span className={classNames("font-medium text-[13px]", !isActive && !isFinished && "text-subtle")}>
        {step.title}
      </span>
      <p className={"text-[12px] text-faint"}>{step.description}</p>
    </div>
  </div>
);

StepItem.displayName = "StepItem";

interface IStepProgressBarProps {
  current: number;
  total: number;
}

export const StepProgressBar: React.FC<IStepProgressBarProps> = ({ current, total }) => {
  return (
    <div className={"flex flex-col"}>
      <span className={"mb-3 tracking-wide uppercase text-[12px] text-subtle"}>
        Step {current + 1} of {total}
      </span>
      <div className={"w-full h-2 rounded-full bg-edge overflow-hidden flex"}>
        <div
          style={{ width: `${((current + 1) / total) * 100}%` }}
          className={"h-full bg-accent rounded-full duration-300 transition-[width]"}
        />
      </div>
    </div>
  );
};

StepProgressBar.displayName = "StepProgressBar";

interface IOnboardingSidebarProps {
  steps: IStep[];
  activeId: string;
}

const SetupSidebar: React.FC<IOnboardingSidebarProps> = ({ steps, activeId }) => {
  const current = Math.max(
    0,
    steps.findIndex((s) => s.id === activeId),
  );
  return (
    <div className={"flex-1 flex flex-col justify-between"}>
      <div className={"flex flex-col py-10"}>
        {steps.map((step, i) => (
          <StepItem
            key={step.id}
            step={step}
            isActive={i === current}
            isFinished={i < current}
            isLast={i === steps.length - 1}
          />
        ))}
      </div>
      <StepProgressBar current={current} total={steps.length} />
    </div>
  );
};

SetupSidebar.displayName = "OnboardingSidebar";
export default SetupSidebar;
