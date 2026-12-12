// A file's column map as a person (or the column names) settled it, and files merged into one table.

import { suggestField, type Table } from "./ingest";

export const MAP_FIELDS: readonly string[] = ["number", "description", "ean", "unit", "weight", "category", "vendor", "vendor_article", "price", "price_unit"];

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

/**
 * An old file's map, through the Business Central columns its columns were mapped onto: a column mapped onto
 * the BC column that holds a field fills that field. Decided columns go before suggested ones; a column
 * decided as "no field" fills none.
 */
export function mapThroughTargets(
  mapping: { fields: Record<string, string | null>; suggested: Record<string, FieldSuggestion> },
  targets: readonly { id: string; map: FieldMap }[],
): FieldMap {
  const fieldOf = new Map(
    targets.flatMap(({ id, map }) => Object.entries(map).map(([field, column]) => [fieldKey(id, column), field])),
  );
  const map: FieldMap = {};
  for (const column of new Set([...Object.keys(mapping.fields), ...Object.keys(mapping.suggested)])) {
    const key = column in mapping.fields ? mapping.fields[column] : mapping.suggested[column]?.field;
    const field = key ? fieldOf.get(key) : undefined;
    if (field && !map[field]) map[field] = column;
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

// --- an old file's columns onto the fields of the Business Central files -----------------------

export type FieldSuggestion = { field: string; score: number };
export type TargetTable = { id: string; table: Table };

/** A Business Central field: the file it comes from and its column there. */
export const fieldKey = (targetId: string, column: string) => `${targetId}:${column}`;

const MIN_SCORE = 0.5;
const VALUE_ROWS = 500;

const clean = (x: string) =>
  x.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");

function trigrams(text: string): Set<string> {
  const padded = `  ${text} `;
  return new Set(Array.from({ length: Math.max(padded.length - 2, 0) }, (_, i) => padded.slice(i, i + 3)));
}

function overlap(a: Set<string>, b: Set<string>, how: "dice" | "jaccard"): number {
  if (a.size === 0 || b.size === 0) return 0;
  const shared = [...a].filter((x) => b.has(x)).length;
  return how === "dice" ? (2 * shared) / (a.size + b.size) : shared / (a.size + b.size - shared);
}

const valuesOf = (table: Table, j: number) =>
  new Set(table.rows.slice(0, VALUE_ROWS).map((r) => (r[j] ?? "").trim().toLowerCase()).filter(Boolean));

/** A column as text for an embedding: its name and a few of its values. */
export const columnText = (table: Table, j: number) =>
  `kolom ${table.names[j]} | voorbeelden: ${[...valuesOf(table, j)].slice(0, 5).join(", ")}`;

/**
 * Per source column the Business Central field that looks most like it, over all target files at once:
 * by the names, by the values they share, or by meaning (`semantic`, from embeddings, when available).
 * A field goes to one column, its best.
 * shortcut: semantic is the raw cosine against the same thresholds as the overlap scores; calibrate on real files.
 */
export function suggestFields(
  source: Table,
  targets: readonly TargetTable[],
  semantic: (column: number, field: string) => number = () => 0,
): Record<string, FieldSuggestion> {
  const names = source.names.map((n) => trigrams(clean(n)));
  const values = source.names.map((_, j) => valuesOf(source, j));
  const pairs = targets.flatMap(({ id, table }) =>
    table.names.flatMap((field, t) => {
      const fieldName = trigrams(clean(field));
      const fieldValues = valuesOf(table, t);
      return source.names.map((column, s) => {
        const byValues =
          fieldValues.size >= 2 && values[s]!.size >= 2 ? 0.9 * overlap(fieldValues, values[s]!, "jaccard") : 0;
        const key = fieldKey(id, field);
        return { key, column, score: Math.max(overlap(fieldName, names[s]!, "dice"), byValues, semantic(s, key)) };
      });
    }),
  );
  const map: Record<string, FieldSuggestion> = {};
  const used = new Set<string>();
  for (const pair of pairs.sort((a, b) => b.score - a.score)) {
    if (pair.score < MIN_SCORE || map[pair.column] || used.has(pair.key)) continue;
    map[pair.column] = { field: pair.key, score: Math.round(pair.score * 100) / 100 };
    used.add(pair.key);
  }
  return map;
}
