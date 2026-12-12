import { CheckIcon } from "lucide-react";
import type { ColumnOption } from "@app/ui/components/column-picker/ColumnPicker";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { ColumnRow } from "./ColumnRow";
import type { Filter } from "./labels";
import type { ColumnRowData } from "./rows";

interface ColumnTableProps {
  current: Filter;
  rows: readonly ColumnRowData[];
  /** While the automatic mapping runs nothing can be changed by hand. */
  locked: boolean;
  optionsOf: (column: string) => ColumnOption[];
  samplesOf: (field: string | null) => readonly string[];
  onChoose: (column: string, choice: string) => void;
  onApprove: (row: ColumnRowData) => void;
  onClear: (column: string) => void;
}

/** The columns of the old file, each with the Business Central field it fills. */
export function ColumnTable({ current, rows, locked, optionsOf, samplesOf, onChoose, onApprove, onClear }: ColumnTableProps) {
  if (rows.length === 0)
    return (
      <EmptyFallback
        size="md"
        icon={<CheckIcon className="size-7 text-success" />}
        title={current === "todo" ? "All columns are mapped" : "Nothing here"}
      />
    );
  return (
    // a disabled fieldset disables every button in it, the pickers included
    <fieldset disabled={locked} className={locked ? "opacity-60" : undefined}>
      <ul>
        {rows.map((row, index) => (
          <ColumnRow
            key={row.name}
            row={row}
            options={optionsOf(row.name)}
            samples={samplesOf(row.field)}
            onChoose={(choice) => onChoose(row.name, choice)}
            onApprove={() => onApprove(row)}
            onClear={() => onClear(row.name)}
            isLast={index + 1 === rows.length}
          />
        ))}
      </ul>
    </fieldset>
  );
}
