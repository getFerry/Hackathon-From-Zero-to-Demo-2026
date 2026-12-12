import { ArrowRightIcon, CheckIcon, ChevronDownIcon } from "lucide-react";
import { Popover } from "radix-ui";
import { Fragment, useEffect, useRef, useState } from "react";
import classNames from "../../classnames";
import SearchBar from "../search-bar/SearchBar";

export interface ColumnOption {
  value: string;
  label: string;
  samples: string;
  /** The other fields this column already fills. */
  elsewhere: string;
  suggested?: boolean;
}

interface IColumnPickerProps {
  value: string;
  /** The value of the "no such column" option, when there is one. */
  absent?: string;
  placeholder: string;
  label: string;
  options: readonly ColumnOption[];
  onChoose: (choice: string) => void;
}

const matches = (option: ColumnOption, query: string) => {
  const q = query.trim().toLowerCase();
  return !q || option.label.toLowerCase().includes(q) || option.samples.toLowerCase().includes(q);
};

/** A searchable list of a file's columns, suggested ones first, each with a few values. */
const ColumnPicker: React.FC<IColumnPickerProps> = ({ value, absent, placeholder, label, options, onChoose }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  const isAbsent = (o: ColumnOption) => absent !== undefined && o.value === absent;
  const columns = options.filter((o) => !isAbsent(o) && matches(o, query));
  const flat = [
    ...columns.filter((o) => o.suggested),
    ...columns.filter((o) => !o.suggested),
    ...(query.trim() ? [] : options.filter(isAbsent)),
  ];
  const groupOf = (o: ColumnOption) => (o.suggested ? "suggested" : isAbsent(o) ? "absent" : "others");

  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const search = (next: string) => {
    setQuery(next);
    setActive(0);
  };
  const choose = (option: ColumnOption | undefined) => {
    if (!option) return;
    setOpen(false);
    onChoose(option.value);
  };
  const shown = options.find((o) => o.value === value)?.label ?? "";

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) search("");
      }}
    >
      <Popover.Trigger
        aria-label={label}
        className="group flex h-8 w-full min-w-44 cursor-pointer items-center justify-between gap-3 rounded-control border border-transparent bg-soft px-3 text-left text-[13px] text-ink hover:bg-edge/70 data-[state=open]:border-accent data-[state=open]:bg-surface"
      >
        <span className={classNames("min-w-0 flex-1 truncate", !shown && "text-subtle")}>{shown || placeholder}</span>
        <ChevronDownIcon className="size-4 shrink-0 text-subtle transition-transform group-data-[state=open]:rotate-180" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          collisionPadding={12}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="z-50 flex max-h-[min(28rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) min-w-80 flex-col rounded-card border border-edge bg-surface shadow-lg shadow-zinc-900/5"
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const by = event.key === "ArrowDown" ? 1 : -1;
              setActive((a) => Math.min(Math.max(a + by, 0), Math.max(flat.length - 1, 0)));
            } else if (event.key === "Enter") {
              event.preventDefault();
              choose(flat[active]);
            }
          }}
        >
          <div className="border-b border-line px-1 py-1">
            <SearchBar
              noTrigger
              autoFocus
              fullWidth
              variant="invisible"
              size="md"
              label="Search columns"
              placeholder="Search columns"
              value={query}
              onChange={search}
            />
          </div>
          <div ref={list} role="listbox" aria-label={label} className="min-h-0 flex-1 overflow-y-auto p-1">
            {flat.length === 0 && <p className="px-3 py-6 text-center text-[12px] text-subtle">No columns found</p>}
            {flat.map((option, i) => {
              const selected = option.value === value;
              const group = groupOf(option);
              const newGroup = i > 0 && group !== groupOf(flat[i - 1]!);
              return (
                <Fragment key={option.value}>
                  {newGroup && <div role="separator" className="mx-1 my-2 border-t border-line" />}
                  {i === 0 && group === "suggested" && (
                    <p className="px-2.5 pt-1.5 pb-1 text-[12px] font-medium text-subtle">Suggested</p>
                  )}
                  <div
                    role="option"
                    aria-selected={selected}
                    data-index={i}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(option)}
                    className={classNames(
                      "flex cursor-pointer items-center gap-3 rounded-control px-2.5 py-2.5",
                      i === active && "bg-soft",
                    )}
                  >
                    <span
                      className={classNames(
                        "shrink-0 text-[13px] text-ink",
                        group !== "absent" && "font-mono",
                        selected && "font-semibold",
                      )}
                    >
                      {option.label}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-subtle">{option.samples}</span>
                    {option.elsewhere && (
                      <span
                        title={`Already used for ${option.elsewhere}`}
                        className="flex max-w-40 shrink-0 items-center gap-1 text-[12px] text-subtle"
                      >
                        <ArrowRightIcon className="size-3 shrink-0" />
                        <span className="truncate">{option.elsewhere}</span>
                      </span>
                    )}
                    {selected && <CheckIcon className="size-4 shrink-0 text-accent-ink" />}
                  </div>
                </Fragment>
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

ColumnPicker.displayName = "ColumnPicker";
export default ColumnPicker;
