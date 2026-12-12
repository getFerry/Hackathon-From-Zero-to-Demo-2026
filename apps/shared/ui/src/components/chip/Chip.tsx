import type { ComponentProps, ReactNode } from "react";
import classNames from "../../classnames";

const TONE = {
  neutral: { chip: "bg-soft text-body", dot: "bg-faint" },
  muted: { chip: "bg-surface text-muted", dot: "bg-edge-strong" },
  accent: { chip: "bg-accent-soft text-accent-ink", dot: "bg-accent" },
  success: { chip: "bg-success-soft text-success-ink", dot: "bg-success" },
  warning: { chip: "bg-warn-soft text-warn-ink", dot: "bg-warn" },
  danger: { chip: "bg-danger-soft text-danger-ink", dot: "bg-danger" },
  ai: { chip: "bg-ai-from text-ai-ink", dot: "bg-ai-ink" },
} as const;

export type ChipTone = keyof typeof TONE;

interface IChipProps extends ComponentProps<"span"> {
  tone?: ChipTone;
  dot?: boolean;
  icon?: ReactNode;
}

const Chip: React.FC<IChipProps> = (props) => {
  const { tone = "neutral", dot = false, icon, className, children, ...rest } = props;
  const style = TONE[tone];
  return (
    <span
      {...rest}
      className={classNames(
        "inline-flex h-6 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium",
        style.chip,
        className,
      )}
    >
      {dot && <span aria-hidden="true" className={classNames("size-1.5 rounded-full", style.dot)} />}
      {icon}
      {children}
    </span>
  );
};

Chip.displayName = "Chip";
export default Chip;
