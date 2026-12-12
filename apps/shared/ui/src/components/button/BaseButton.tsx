import { Slot } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import classNames from "../../classnames";

const VARIANT = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover disabled:hover:bg-primary",
  secondary: "border border-edge bg-surface text-ink hover:bg-backdrop disabled:hover:bg-surface",
  subtle: "bg-surface-hover text-body hover:bg-edge disabled:hover:bg-surface-hover",
  danger: "bg-danger text-white hover:bg-danger/85 disabled:hover:bg-danger",
  link: "text-accent-ink hover:text-accent-deep",
  ghost: "hover:bg-surface-hover disabled:hover:bg-transparent",
  bare: "",
  "text-hover": "hover:text-zinc-100 w-fit p-0",
  ai: "text-ai-ink",
} as const;

export const SIZE = {
  sm: "h-8 gap-1.5 rounded-xl px-3 text-[13px]",
  md: "h-8 gap-2 rounded-xl px-3 text-[13px]",
  lg: "h-8 gap-2 rounded-xl px-3 text-[13px]",
  icon: "size-8 rounded-xl",
  "icon-sm": "size-8 rounded-xl",
  inline: "gap-1.5 text-[13px]",
} as const;

const SHAPE = {
  rectangle: "",
  square: "aspect-square px-0",
  circle: "aspect-square rounded-xl px-0",
} as const;

export type ButtonVariant = keyof typeof VARIANT;
export type ButtonSize = keyof typeof SIZE;
export type ButtonShape = keyof typeof SHAPE;

export type BaseButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  asChild?: boolean;
};

export function BaseButton({
  variant = "primary",
  size = "md",
  shape = "rectangle",
  iconLeft,
  iconRight,
  asChild = false,
  className,
  children,
  ...props
}: BaseButtonProps) {
  const Component = asChild ? Slot.Root : "button";
  return (
    <Component
      className={
        variant === "bare"
          ? className
          : classNames(
              "inline-flex cursor-pointer items-center justify-center font-medium whitespace-nowrap",
              "[&_svg:not([class*=size-])]:size-4 [&_svg]:shrink-0",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              "disabled:pointer-events-none disabled:opacity-50",
              VARIANT[variant],
              SIZE[size],
              SHAPE[shape],
              className,
            )
      }
      {...props}
    >
      {iconLeft}
      <Slot.Slottable>{children}</Slot.Slottable>
      {iconRight}
    </Component>
  );
}
