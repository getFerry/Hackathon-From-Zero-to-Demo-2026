// A file's column map as a person (or the column names) settled it, and files merged into one table.

import { suggestField, type Table } from "./ingest";

export const MAP_FIELDS: readonly string[] = ["number", "description", "ean", "unit", "weight", "category", "vendor"];

type Mappable = { table: Table; decisions: Record<string, string | null> };
export type FieldMap = Record<string, string>;

const MIN_ROWS = 3;

/** What a column holds, from its values: how full, how unique, how long, how texty. */
function profile(table: Table, j: number) {
  const values = table.rows.map((r) => (r[j] ?? "").trim()).filter(Boolean);
  const count = Math.max(values.length, 1);
  return {
    fill: values.length / Math.max(table.rows.length, 1),
    unique: new Set(values).size / count,
    distinct: new Set(values).size,
    avgLength: values.reduce((sum, v) => sum + v.length, 0) / count,
    maxLength: values.reduce((max, v) => Math.max(max, v.length), 0),
    withLetters: values.filter((v) => /\p{L}/u.test(v)).length / count,
    barcodes: values.filter((v) => /^\d{8}$|^\d{12,14}$/.test(v)).length / count,
  };
}

/**
 * The column per field, found without a person: by the column's name first, then, for the fields that
 * name did not give, by what the values look like (barcodes, unique short codes, long texts, a few short units).
 */
export function suggestMap(table: Table): FieldMap {
  const map: FieldMap = {};
  for (const field of MAP_FIELDS) {
    const column = table.names.find((name) => suggestField(name) === field);
    if (column) map[field] = column;
  }
  if (table.rows.length < MIN_ROWS) return map;

  const taken = new Set(Object.values(map));
  const stats = table.names.map((name, j) => ({ name, ...profile(table, j) })).filter((c) => !taken.has(c.name));
  const take = (field: string, pick: () => string | undefined) => {
    if (map[field]) return;
    const name = pick();
    if (name === undefined) return;
    map[field] = name;
    const at = stats.findIndex((c) => c.name === name);
    if (at >= 0) stats.splice(at, 1);
  };
  take("ean", () => stats.find((c) => c.fill >= 0.2 && c.barcodes >= 0.8)?.name);
  take("number", () => stats.find((c) => c.fill >= 0.9 && c.unique >= 0.95 && c.avgLength <= 20)?.name);
  take(
    "description",
    () =>
      [...stats].filter((c) => c.fill >= 0.8 && c.avgLength >= 6 && c.withLetters >= 0.8).sort((a, b) => b.avgLength - a.avgLength)[0]
        ?.name,
  );
  take("unit", () => stats.find((c) => c.fill >= 0.8 && c.distinct <= 12 && c.maxLength <= 6 && c.withLetters >= 0.8)?.name);
  return map;
}

/** Per field the approved column, else the suggested one; fields marked absent get none. */
export function resolveMap({ table, decisions }: Mappable): FieldMap {
  const suggested = suggestMap(table);
  const map: FieldMap = {};
  for (const field of MAP_FIELDS) {
    const decided = decisions[field];
    if (decided === null) continue;
    const column = decided ?? suggested[field];
    if (column) map[field] = column;
  }
  return map;
}

/** A run needs at least an item number and a description. */
export const isRunnable = (map: FieldMap) => Boolean(map.number && map.description);

/** One table with a column per field: the rows of every file below each other, fields a file lacks left empty. */
export function mergeTables(items: { table: Table; map: FieldMap }[]): { table: Table; map: FieldMap } {
  const fields = MAP_FIELDS.filter((field) => items.some((item) => item.map[field]));
  const rows = items.flatMap(({ table, map }) => {
    const index = fields.map((field) => (map[field] ? table.names.indexOf(map[field]) : -1));
    return table.rows.map((row) => index.map((i) => (i < 0 ? "" : (row[i] ?? ""))));
  });
  const table: Table = { names: [...fields], rows, encoding: "utf-8", delimiter: null, report: {} };
  return { table, map: Object.fromEntries(fields.map((field) => [field, field])) };
}
