import { CheckIcon, MinusIcon } from "lucide-react";
import { Checkbox } from "radix-ui";
import { type ComponentProps, type ReactNode, useId } from "react";
import classNames from "../../classnames";

const SIZES = {
  sm: { box: "size-3.5 rounded-[4px]", icon: "size-2.5" },
  md: { box: "size-[18px] rounded-[5px]", icon: "size-3" },
  lg: { box: "size-[22px] rounded-md", icon: "size-4" },
};

export function CheckBox({
  size = "md",
  label,
  className,
  id,
  ...props
}: ComponentProps<typeof Checkbox.Root> & {
  label?: ReactNode;
  size?: keyof typeof SIZES;
}) {
  const generated = useId();
  const checkId = id ?? generated;
  return (
    <span className="inline-flex items-center gap-2.5">
      <Checkbox.Root
        id={checkId}
        className={classNames(
          "flex shrink-0 cursor-pointer items-center justify-center border border-edge-strong bg-surface text-on-accent outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-60 data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=indeterminate]:border-accent data-[state=indeterminate]:bg-accent",
          SIZES[size].box,
          className,
        )}
        {...props}
      >
        <Checkbox.Indicator>
          {props.checked === "indeterminate" ? (
            <MinusIcon className={SIZES[size].icon} />
          ) : (
            <CheckIcon className={SIZES[size].icon} />
          )}
        </Checkbox.Indicator>
      </Checkbox.Root>
      {label && (
        <label htmlFor={checkId} className="cursor-pointer text-[12px] text-ink">
          {label}
        </label>
      )}
    </span>
  );
}
