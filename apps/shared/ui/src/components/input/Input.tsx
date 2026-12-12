import type { ComponentProps } from "react";
import classNames from "../../classnames";

const VARIANT = {
  default: "h-8 rounded-xl px-3 text-[13px]",
  card: "h-8 rounded-xl px-3 text-[13px]",
} as const;

export function Input({
  className,
  variant = "default",
  ...props
}: ComponentProps<"input"> & { variant?: keyof typeof VARIANT }) {
  return (
    <input
      autoComplete="off"
      className={classNames(
        "w-full border border-edge-strong bg-surface outline-none disabled:opacity-60",
        "focus:border-accent focus:ring-1 focus:ring-accent",
        "aria-invalid:border-danger aria-invalid:focus:ring-danger/20",
        VARIANT[variant],
        className,
      )}
      {...props}
    />
  );
}
