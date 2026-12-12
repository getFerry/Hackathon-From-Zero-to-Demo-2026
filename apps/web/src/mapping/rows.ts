// The rows of the mapping screen: one per column of the old ERP file, each with the Business Central field
// it fills (from any BC file of the project), from what a person decided and what the automatic mapping suggested.
import type { ColumnOption } from "@app/ui/components/column-picker/ColumnPicker";
import type { UploadColumn } from "../matching/queries";
import type { Filter, RowSort } from "./labels";

export type TargetFile = { id: string; filename: string; columns: { name: string; samples: string[] }[] };
export type Suggestion = { field: string; score: number };

export type MappedUpload = {
  upload_id: string;
  filename: string;
  columns: UploadColumn[];
  targets: TargetFile[];
  /** Per column: the field key a person chose, or null for "fills no field". */
  fields: Record<string, string | null>;
  suggested: Record<string, Suggestion>;
};

/** todo: suggested, waiting for a person. open: nothing suggested. */
export type RowState = "todo" | "open" | "confirmed" | "absent";
export type ColumnRowData = {
  name: string;
  /** Values of the column in the old file. */
  samples: string[];
  field: string | null;
  state: RowState;
  score: number | null;
};

/** A Business Central field, over all BC files of the project. */
export type TargetField = { key: string; label: string; samples: string[] };

export const NO_FIELD = "__none__";

/** Same key as the API's `fieldKey`. */
const keyOf = (targetId: string, column: string) => `${targetId}:${column}`;

export const targetFields = (info: MappedUpload): TargetField[] =>
  info.targets.flatMap((target) =>
    target.columns.map((field) => ({
      key: keyOf(target.id, field.name),
      label: `${target.filename} › ${field.name}`,
      samples: field.samples,
    })),
  );

export function columnRows(info: MappedUpload): ColumnRowData[] {
  return info.columns.map((column): ColumnRowData => {
    const base = { name: column.name, samples: column.samples };
    const decided = info.fields[column.name];
    if (decided === null) return { ...base, field: null, state: "absent", score: null };
    if (decided !== undefined) return { ...base, field: decided, state: "confirmed", score: null };
    const suggestion = info.suggested[column.name];
    return suggestion
      ? { ...base, field: suggestion.field, state: "todo", score: suggestion.score }
      : { ...base, field: null, state: "open", score: null };
  });
}

export const isDone = (row: ColumnRowData) => row.state === "confirmed" || row.state === "absent";

export function rowCounts(rows: readonly ColumnRowData[]): Record<Filter, number> {
  const done = rows.filter(isDone).length;
  return { todo: rows.length - done, done, all: rows.length };
}

export const filterRows = (rows: readonly ColumnRowData[], filter: Filter) =>
  rows.filter((row) => filter === "all" || isDone(row) === (filter === "done"));

const attention = (row: ColumnRowData) => (row.state === "todo" ? 0 : row.state === "open" ? 1 : 2);

export function sortRows(rows: readonly ColumnRowData[], sort: RowSort): ColumnRowData[] {
  const by: Record<RowSort, (a: ColumnRowData, b: ColumnRowData) => number> = {
    file: () => 0,
    name: (a, b) => a.name.localeCompare(b.name),
    attention: (a, b) => attention(a) - attention(b) || (a.score ?? 1) - (b.score ?? 1),
  };
  return [...rows].sort(by[sort]);
}

/** The filter to show first: what is left to do, or everything when nothing is. */
export const currentFilter = (filter: Filter | null, todo: number): Filter => filter ?? (todo > 0 ? "todo" : "all");

/** The fields a column can fill, the suggested one marked, each with the other columns that already fill it. */
export function pickerOptions(
  info: MappedUpload,
  fields: readonly TargetField[],
  rows: readonly ColumnRowData[],
  column: string,
): ColumnOption[] {
  return fields.map((field) => ({
    value: field.key,
    label: field.label,
    samples: field.samples.slice(0, 3).join(" · "),
    suggested: info.suggested[column]?.field === field.key,
    elsewhere: rows
      .filter((r) => r.name !== column && r.field === field.key)
      .map((r) => r.name)
      .join(", "),
  }));
}
