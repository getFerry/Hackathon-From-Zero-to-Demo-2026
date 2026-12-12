import type { ReactNode } from "react";
import classNames from "../../classnames";

const TONE = {
  danger: { box: "border-danger-line bg-danger-soft text-danger-ink", icon: "text-danger" },
  warning: { box: "border-warn/30 bg-warn-soft text-warn-ink", icon: "text-warn" },
  info: { box: "border-accent-line bg-accent-soft text-accent-deep", icon: "" },
  neutral: { box: "border-edge bg-soft text-body", icon: "" },
  success: { box: "border-success-line bg-success-soft text-success-ink", icon: "text-success" },
} as const;

export function Alert({
  tone,
  icon,
  className,
  children,
}: {
  tone: keyof typeof TONE;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const style = TONE[tone];
  return (
    <p
      role={tone === "danger" ? "alert" : "status"}
      className={classNames(
        "flex items-start gap-2.5 rounded-control border px-3.5 py-2.5 text-[12px]",
        style.box,
        className,
      )}
    >
      {icon && (
        <span className={classNames("mt-px flex shrink-0 items-center [&>svg]:size-4", style.icon)}>{icon}</span>
      )}
      <span>{children}</span>
    </p>
  );
}
