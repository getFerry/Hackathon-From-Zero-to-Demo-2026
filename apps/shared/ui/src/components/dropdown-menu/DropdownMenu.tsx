import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { DropdownMenu as Primitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import classNames from "../../classnames";
import Tooltip from "../tooltip/Tooltip";
import { CheckBox } from "../checkbox/CheckBox";

interface IDropdownMenuProps extends Omit<ComponentProps<typeof Primitive.Content>, "children"> {
  trigger: ReactNode;
  tooltip?: ReactNode;
  children?: ReactNode;
  triggerProps?: Omit<ComponentProps<typeof Primitive.Trigger>, "asChild" | "children">;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function DropdownMenu({
  trigger,
  tooltip,
  children,
  triggerProps,
  open,
  onOpenChange,
  className,
  ...contentProps
}: IDropdownMenuProps) {
  const button = (
    <Primitive.Trigger asChild {...triggerProps}>
      {trigger}
    </Primitive.Trigger>
  );
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      {tooltip ? <Tooltip content={tooltip}>{button}</Tooltip> : button}
      <Primitive.Portal>
        <Primitive.Content
          sideOffset={8}
          className={classNames("z-50 w-64 rounded-xl border border-edge bg-surface p-1.5 shadow-lg", className)}
          {...contentProps}
        >
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      className={classNames(
        "flex h-8 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-left text-[13px] text-ink outline-none data-[disabled]:cursor-default data-[disabled]:text-subtle data-[highlighted]:bg-soft",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuSeparator() {
  return <Primitive.Separator className="mx-1.5 my-1.5 h-px bg-soft" />;
}

export function DropdownMenuLabel({ className, ...props }: ComponentProps<typeof Primitive.Label>) {
  return (
    <Primitive.Label className={classNames("px-3 py-1.5 text-[13px] font-medium text-subtle", className)} {...props} />
  );
}

export const DropdownMenuRadioGroup = Primitive.RadioGroup;

export function DropdownMenuRadioItem({
  className,
  children,
  indicator = "start",
  ...props
}: ComponentProps<typeof Primitive.RadioItem> & { indicator?: "start" | "end" }) {
  return (
    <Primitive.RadioItem
      className={classNames(
        "flex h-8 cursor-pointer items-center gap-2.5 rounded-lg text-left text-[13px] text-ink outline-none data-[highlighted]:bg-soft relative",
        indicator === "start" ? "pl-8 pr-2.5" : "px-2.5",
        className,
      )}
      {...props}
    >
      <Primitive.ItemIndicator className={indicator === "start" ? "absolute left-2.5" : "order-last ml-auto shrink-0"}>
        <CheckIcon className="size-4 text-accent" />
      </Primitive.ItemIndicator>
      {children}
    </Primitive.RadioItem>
  );
}

export function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: ComponentProps<typeof Primitive.CheckboxItem>) {
  return (
    <Primitive.CheckboxItem
      checked={checked}
      className={classNames(
        "flex h-8 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] text-ink outline-none data-[highlighted]:bg-soft data-[disabled]:cursor-default data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
      <span aria-hidden className="pointer-events-none ml-auto flex">
        <CheckBox size="sm" checked={checked === true} tabIndex={-1} />
      </span>
    </Primitive.CheckboxItem>
  );
}

export const DropdownMenuSub = Primitive.Sub;

export function DropdownMenuSubTrigger({ className, children, ...props }: ComponentProps<typeof Primitive.SubTrigger>) {
  return (
    <Primitive.SubTrigger
      className={classNames(
        "flex h-8 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-left text-[13px] text-ink outline-none data-[highlighted]:bg-soft data-[state=open]:bg-soft",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto size-4 text-subtle" />
    </Primitive.SubTrigger>
  );
}

export function DropdownMenuSubContent({ className, ...props }: ComponentProps<typeof Primitive.SubContent>) {
  return (
    <Primitive.Portal>
      <Primitive.SubContent
        sideOffset={6}
        className={classNames(
          "z-50 max-h-80 w-56 overflow-y-auto rounded-xl border border-edge bg-surface p-1.5 shadow-lg",
          className,
        )}
        {...props}
      />
    </Primitive.Portal>
  );
}
