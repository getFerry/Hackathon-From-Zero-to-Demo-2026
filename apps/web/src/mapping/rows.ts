// The rows of the mapping screen, derived from an upload's columns and the decisions a person made.
import type { ColumnOption } from "@app/ui/components/column-picker/ColumnPicker";
import type { ColumnMap, Field, UploadColumn } from "../matching/queries";
import { FIELD_NAME, FIELD_REQUIRED, MAP_FIELDS, type Filter, type RowSort } from "./labels";

export type MappedUpload = {
  upload_id: string;
  filename: string;
  columns: UploadColumn[];
  /** A column per decided field; null = the file has no such column. */
  decisions: Partial<Record<Field, string | null>>;
};

/** todo: a column is suggested, a person has not approved it. open: nothing to suggest. */
export type RowState = "todo" | "open" | "confirmed" | "absent";
export type FieldRowData = { field: Field; column: string | null; state: RowState };

export const NO_COLUMN = "__absent__";

const suggestedColumn = (info: MappedUpload, field: Field) =>
  info.columns.find((c) => c.suggested_field === field)?.name ?? null;

export function fieldRows(info: MappedUpload): FieldRowData[] {
  return MAP_FIELDS.map((field) => {
    const decided = info.decisions[field];
    if (decided === null) return { field, column: null, state: "absent" };
    if (decided !== undefined) return { field, column: decided, state: "confirmed" };
    const suggested = suggestedColumn(info, field);
    return { field, column: suggested, state: suggested ? "todo" : "open" };
  });
}

export const isDone = (row: FieldRowData) => row.state === "confirmed" || row.state === "absent";

export function rowCounts(rows: readonly FieldRowData[]): Record<Filter, number> {
  const done = rows.filter(isDone).length;
  return { todo: rows.length - done, done, all: rows.length };
}

export const filterRows = (rows: readonly FieldRowData[], filter: Filter) =>
  rows.filter((row) => filter === "all" || isDone(row) === (filter === "done"));

const attention = (row: FieldRowData) => (row.state === "open" && FIELD_REQUIRED[row.field] ? 0 : isDone(row) ? 2 : 1);

export function sortRows(rows: readonly FieldRowData[], sort: RowSort): FieldRowData[] {
  const by: Record<RowSort, (a: FieldRowData, b: FieldRowData) => number> = {
    field: () => 0,
    name: (a, b) => FIELD_NAME[a.field].localeCompare(FIELD_NAME[b.field]),
    attention: (a, b) => attention(a) - attention(b),
  };
  return [...rows].sort(by[sort]);
}

/** The filter to show first: what is left to do, or everything when nothing is. */
export const currentFilter = (filter: Filter | null, todo: number): Filter => filter ?? (todo > 0 ? "todo" : "all");

/** The column map a run needs: every field that has a column, approved or suggested. */
export function columnMap(info: MappedUpload): ColumnMap {
  const map: ColumnMap = {};
  for (const row of fieldRows(info)) if (row.column) map[row.field] = row.column;
  return map;
}

export const isRunnable = (info: MappedUpload | undefined) =>
  info !== undefined && (Object.keys(FIELD_REQUIRED) as Field[]).every((f) => !FIELD_REQUIRED[f] || columnMap(info)[f]);

/** The columns a field can take, suggested ones marked, each with the other fields it already fills. */
export function pickerOptions(info: MappedUpload, rows: readonly FieldRowData[], field: Field): ColumnOption[] {
  return info.columns.map((column) => ({
    value: column.name,
    label: column.name,
    samples: column.samples.slice(0, 3).join(" · "),
    suggested: column.suggested_field === field,
    elsewhere: rows
      .filter((r) => r.field !== field && r.column === column.name)
      .map((r) => FIELD_NAME[r.field])
      .join(", "),
  }));
}

/** Columns that fill no field. */
export const freeColumns = (info: MappedUpload, rows: readonly FieldRowData[]): UploadColumn[] =>
  info.columns.filter((column) => !rows.some((r) => r.column === column.name));
