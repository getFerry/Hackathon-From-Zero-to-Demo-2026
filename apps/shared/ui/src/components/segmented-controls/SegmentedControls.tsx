import { ToggleGroup } from "radix-ui";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import classNames from "../../classnames";
import Tooltip from "../tooltip/Tooltip";

export type SegmentOption<T extends string> = {
  value: T;
  label?: ReactNode;
  icon?: ReactNode;
  ariaLabel?: string;
  toolTip?: string;
};

const SIZES = {
  sm: "h-7 gap-2 px-3 text-[13px] [&>svg]:size-4",
  md: "h-7 gap-2 px-3 text-[13px] [&>svg]:size-4",
  lg: "h-7 gap-2 px-3 text-[13px] [&>svg]:size-4",
} as const;

export type SegmentedSize = keyof typeof SIZES;

interface IThumb {
  left: number;
  width: number;
}

const SegmentedControls = <T extends string>({
  value,
  options,
  onChange,
  label,
  size = "md",
  stretch = false,
}: {
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
  label: string;
  size?: SegmentedSize;
  stretch?: boolean;
}) => {
  const items = useRef(new Map<string, HTMLButtonElement>());
  const [thumb, setThumb] = useState<IThumb | null>(null);
  // The first placement must not slide in from the left edge.
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const el = items.current.get(value);
      if (el) setThumb({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    const frame = requestAnimationFrame(() => setAnimate(true));
    const root = items.current.get(value)?.parentElement;
    const observer = root ? new ResizeObserver(measure) : null;
    if (root) observer?.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [value, options, size]);

  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(next) => next && onChange(next as T)}
      aria-label={label}
      className={classNames(
        "relative h-8 gap-0.5 rounded-xl bg-soft p-0.5",
        stretch ? "grid w-full auto-cols-fr grid-flow-col" : "inline-flex",
      )}
    >
      {thumb && (
        <span
          aria-hidden="true"
          style={{ transform: `translateX(${thumb.left}px)`, width: thumb.width }}
          className={classNames(
            "pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-[10px] bg-surface shadow-xs",
            animate &&
              "transition-[transform,width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          )}
        />
      )}
      {options.map((option) => {
        const item = (
          <ToggleGroup.Item
            key={option.value}
            ref={(el) => {
              if (el) items.current.set(option.value, el);
              else items.current.delete(option.value);
            }}
            value={option.value}
            aria-label={option.ariaLabel}
            className={classNames(
              "relative inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-[10px] font-medium text-muted outline-none transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent data-[state=on]:text-ink",
              SIZES[size],
              stretch && "min-w-0",
            )}
          >
            {option.icon}
            {option.label}
          </ToggleGroup.Item>
        );
        return option.toolTip ? (
          <Tooltip key={option.value} content={option.toolTip}>
            {item}
          </Tooltip>
        ) : (
          item
        );
      })}
    </ToggleGroup.Root>
  );
};

SegmentedControls.displayName = "SegmentedControls";
export default SegmentedControls;
