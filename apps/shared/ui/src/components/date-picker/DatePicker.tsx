import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { Popover } from "radix-ui";
import { type ComponentProps, useState } from "react";
import classNames from "../../classnames";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTH = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
const SHOWN = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

const pad = (n: number) => String(n).padStart(2, "0");
/** Local calendar date as yyyy-mm-dd (never via toISOString, which shifts to UTC). */
export const toISODate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parse = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y!, m! - 1, d);
};

/** 6 weeks of days (Monday first) around the month of `month`. */
function grid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i));
}

type DatePickerProps = Omit<ComponentProps<"button">, "value" | "onChange"> & {
  /** yyyy-mm-dd, or "" for no date. */
  value: string;
  onChange: (value: string) => void;
  /** Earliest pickable day, yyyy-mm-dd. */
  min?: string;
  placeholder?: string;
};

export function DatePicker({ value, onChange, min, placeholder = "Pick a date", className, ...props }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => (value ? parse(value) : new Date()));
  const today = toISODate(new Date());

  const shift = (by: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + by, 1));
  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setMonth(value ? parse(value) : new Date());
        setOpen(next);
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          className={classNames(
            "flex h-8 w-full cursor-pointer items-center gap-2 rounded-xl border border-edge-strong bg-surface px-3 text-left text-[13px] outline-none",
            "focus:border-accent focus:ring-1 focus:ring-accent aria-invalid:border-danger aria-invalid:focus:ring-danger/20",
            !value && "text-faint",
            className,
          )}
          {...props}
        >
          <CalendarIcon className="size-4 shrink-0 text-subtle" />
          <span className="min-w-0 flex-1 truncate">{value ? SHOWN.format(parse(value)) : placeholder}</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="t-dropdown z-[70] w-70 rounded-2xl border border-edge bg-surface p-3 text-ink shadow-lg outline-none"
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => shift(-1)}
              className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-subtle hover:bg-surface-hover"
            >
              <ChevronLeftIcon className="size-4" />
            </button>
            <span className="text-[13px] font-medium" aria-live="polite">
              {MONTH.format(month)}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => shift(1)}
              className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-subtle hover:bg-surface-hover"
            >
              <ChevronRightIcon className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] text-faint">
            {WEEKDAYS.map((day) => (
              <span key={day} className="py-1">
                {day}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-0.5">
            {grid(month).map((day) => {
              const iso = toISODate(day);
              const selected = iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={!!min && iso < min}
                  aria-label={SHOWN.format(day)}
                  aria-pressed={selected}
                  onClick={() => pick(iso)}
                  className={classNames(
                    "flex size-8 cursor-pointer items-center justify-center justify-self-center rounded-full text-[12px] disabled:cursor-default disabled:opacity-30",
                    day.getMonth() !== month.getMonth() && !selected && "text-faint",
                    selected ? "bg-accent text-on-accent" : "hover:bg-surface-hover disabled:hover:bg-transparent",
                    iso === today && !selected && "border border-accent",
                  )}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[12px]">
            <button
              type="button"
              disabled={!!min && today < min}
              onClick={() => pick(today)}
              className="cursor-pointer text-accent-ink hover:text-accent-deep disabled:cursor-default disabled:opacity-40"
            >
              Today
            </button>
            {value && (
              <button
                type="button"
                onClick={() => pick("")}
                className="flex cursor-pointer items-center gap-1 text-muted hover:text-ink"
              >
                <XIcon className="size-3" />
                Clear
              </button>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
