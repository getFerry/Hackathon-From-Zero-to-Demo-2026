import { ChevronDownIcon, CheckIcon } from "lucide-react";
import { Select as Primitive } from "radix-ui";
import classNames from "../../classnames";

const BOX = {
  trigger: "h-8 min-w-[136px] gap-2 rounded-xl px-3 text-[13px]",
  item: "h-8 px-3 text-[13px]",
  icon: "size-4",
} as const;
const SIZE = { xs: BOX, sm: BOX, md: BOX, card: BOX, lg: BOX } as const;

export type SelectSize = keyof typeof SIZE;

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export function Select<T extends string>({
  value,
  options,
  placeholder,
  onChange,
  disabled = false,
  size = "md",
  label,
}: {
  value: T | "";
  options: readonly SelectOption<T>[];
  placeholder: string;
  onChange: (value: T) => void;
  disabled?: boolean;
  size?: SelectSize;
  label: string;
}) {
  const style = SIZE[size];
  return (
    <Primitive.Root value={value} onValueChange={(next) => onChange(next as T)} disabled={disabled}>
      <Primitive.Trigger
        aria-label={label}
        className={classNames(
          "group flex cursor-pointer items-center justify-between border border-edge bg-surface text-left text-ink hover:border-edge-strong disabled:cursor-default disabled:opacity-60 data-[placeholder]:text-subtle data-[state=open]:border-accent",
          style.trigger,
        )}
      >
        <span className="min-w-0 flex-1 truncate">
          <Primitive.Value placeholder={placeholder} />
        </span>
        <Primitive.Icon asChild>
          <ChevronDownIcon
            className={classNames(
              "shrink-0 text-subtle transition-transform group-data-[state=open]:rotate-180",
              style.icon,
            )}
          />
        </Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content
          position="popper"
          align="end"
          sideOffset={4}
          collisionPadding={12}
          // A long list scrolls inside the space the window has left, instead of running off it.
          className="z-50 flex max-h-[min(24rem,var(--radix-select-content-available-height))] max-w-80 min-w-(--radix-select-trigger-width) flex-col rounded-2xl border border-edge bg-surface p-1 shadow-lg shadow-zinc-900/5"
        >
          <Primitive.Viewport className="min-h-0 flex-1 overflow-y-auto">
            {options.map((option) => (
              <Primitive.Item
                key={option.value}
                value={option.value}
                className={classNames(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-xl text-body outline-none data-[highlighted]:bg-soft data-[state=checked]:font-medium data-[state=checked]:text-ink",
                  style.item,
                )}
              >
                <span className="min-w-0 flex-1 truncate">
                  <Primitive.ItemText>{option.label}</Primitive.ItemText>
                </span>
                <Primitive.ItemIndicator>
                  <CheckIcon className={classNames("text-accent-ink", style.icon)} />
                </Primitive.ItemIndicator>
              </Primitive.Item>
            ))}
          </Primitive.Viewport>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
