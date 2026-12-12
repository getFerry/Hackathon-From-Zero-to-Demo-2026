import { HoverCard } from "radix-ui";

interface IColumnNameProps {
  name: string;
  samples: readonly string[];
}

/** A column's name with its first value under it; hover for more values. */
const ColumnName: React.FC<IColumnNameProps> = ({ name, samples }) => {
  const label = (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="truncate font-mono text-[13px] font-medium text-ink">{name}</span>
      {samples[0] && <span className="truncate text-[12px] text-subtle">{samples[0]}</span>}
    </span>
  );
  if (samples.length === 0) return label;

  return (
    <HoverCard.Root openDelay={150} closeDelay={80}>
      <HoverCard.Trigger asChild>
        <span
          tabIndex={0}
          className="inline-flex max-w-full cursor-default rounded-md focus-visible:outline-2 focus-visible:outline-accent"
        >
          {label}
        </span>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="bottom"
          align="start"
          sideOffset={6}
          className="z-50 w-64 rounded-[10px] border border-edge bg-surface p-3 shadow-lg shadow-zinc-900/5"
        >
          <p className="mb-2 text-[12px] font-medium text-subtle">Sample values</p>
          <ul className="space-y-1">
            {samples.map((value) => (
              <li
                key={value}
                title={value}
                className="truncate rounded-md bg-backdrop px-2 py-1 font-mono text-[12px] whitespace-pre text-ink"
              >
                {value}
              </li>
            ))}
          </ul>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
};

ColumnName.displayName = "ColumnName";
export default ColumnName;
