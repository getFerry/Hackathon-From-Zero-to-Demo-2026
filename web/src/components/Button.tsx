import type { ReactNode } from "react";
import classNames from "../utils/classnames";

type Variant = "primary" | "secondary" | "danger";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "bg-accent text-white hover:bg-accent/90",
  secondary: "border border-edge-strong bg-surface text-ink hover:bg-surface-muted",
  danger: "border border-edge-strong bg-surface text-bad hover:bg-bad-soft",
};

interface ButtonProps {
  onClick: () => void;
  variant?: Variant;
  disabled?: boolean;
  /** De sneltoets, alleen om te tonen. */
  shortcut?: string;
  className?: string;
  children: ReactNode;
}

export function Button({ onClick, variant = "secondary", disabled, shortcut, className, children }: ButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={classNames(
        "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50",
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {children}
      {shortcut && <kbd className="rounded border border-current/30 px-1 text-xs opacity-70">{shortcut}</kbd>}
    </button>
  );
}
