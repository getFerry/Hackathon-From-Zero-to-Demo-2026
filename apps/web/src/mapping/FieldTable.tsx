import { CheckIcon } from "lucide-react";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import Chip from "@app/ui/components/chip/Chip";
import type { ColumnOption } from "@app/ui/components/column-picker/ColumnPicker";
import type { Field, UploadColumn } from "../matching/queries";
import { ColumnRow } from "./ColumnRow";
import { FieldRow } from "./FieldRow";
import type { Filter } from "./labels";
import type { FieldRowData } from "./rows";

interface FieldTableProps {
  current: Filter;
  rows: readonly FieldRowData[];
  optionsOf: (field: Field) => ColumnOption[];
  free: readonly UploadColumn[];
  samplesOf: (column: string | null) => readonly string[];
  onChoose: (field: Field, choice: string) => void;
  onChooseFree: (column: UploadColumn, field: Field) => void;
  onApprove: (row: FieldRowData) => void;
  onClear: (field: Field) => void;
}

/** The fields of the target, each with the column of the file that fills it. */
export function FieldTable({ current, rows, optionsOf, free, samplesOf, onChoose, onChooseFree, onApprove, onClear }: FieldTableProps) {
  if (rows.length === 0 && free.length === 0)
    return (
      <EmptyFallback
        size="md"
        icon={<CheckIcon className="size-7 text-success" />}
        title={current === "todo" ? "All fields are mapped" : "Nothing here"}
      />
    );
  return (
    <ul>
      {rows.map((row, index) => (
        <FieldRow
          key={row.field}
          row={row}
          options={optionsOf(row.field)}
          samples={samplesOf(row.column)}
          onChoose={(choice) => onChoose(row.field, choice)}
          onApprove={() => onApprove(row)}
          onClear={() => onClear(row.field)}
          isLast={index + 1 === rows.length && free.length === 0}
        />
      ))}
      {free.length > 0 && (
        <li className="flex items-center justify-between gap-6 border-b border-line bg-backdrop px-5 py-2.5">
          <p className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-body">
            Columns that fill no field
            <Chip>{free.length}</Chip>
          </p>
          <p className="min-w-0 truncate text-right text-[12px] text-subtle">Give a column a field if it should count.</p>
        </li>
      )}
      {free.map((column, index) => (
        <ColumnRow
          key={column.name}
          column={column}
          onChoose={(field) => onChooseFree(column, field)}
          isLast={index + 1 === free.length}
        />
      ))}
    </ul>
  );
}
