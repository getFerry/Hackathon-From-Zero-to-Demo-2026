import { Switch } from "radix-ui";
import { type ComponentProps, type ReactNode, useId } from "react";
import classNames from "../../classnames";

export function Toggle({ label, className, id, ...props }: ComponentProps<typeof Switch.Root> & { label?: ReactNode }) {
  const generated = useId();
  const toggleId = id ?? generated;
  return (
    <span className="inline-flex items-center gap-2.5">
      <Switch.Root
        id={toggleId}
        className={classNames(
          "h-5 w-9 shrink-0 cursor-pointer rounded-full bg-edge-strong outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-60 data-[state=checked]:bg-accent",
          className,
        )}
        {...props}
      >
        <Switch.Thumb className="block size-4 translate-x-0.5 rounded-full bg-surface shadow-xs transition-transform data-[state=checked]:translate-x-[18px]" />
      </Switch.Root>
      {label && (
        <label htmlFor={toggleId} className="cursor-pointer text-[12px] text-ink">
          {label}
        </label>
      )}
    </span>
  );
}
