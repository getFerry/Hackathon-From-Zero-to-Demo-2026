// What one column of an upload holds: how full it is, its shapes and its most common values,
// for the column detail on the source page.

export type ColumnProfile = {
  row_count: number;
  empty_count: number;
  distinct_count: number;
  min_length: number | null;
  avg_length: number | null;
  max_length: number | null;
  patterns: { pattern: string; count: number; example: string }[];
  top_values: { value: string; count: number }[];
};

const TOP = 10;

/** "AB-123" → "AA-999": letters to A, digits to 9, the rest as is. */
export const shape = (value: string) => value.replace(/\p{L}/gu, "A").replace(/\p{N}/gu, "9");

function top<T>(counts: Map<string, T & { count: number }>) {
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, TOP);
}

export function profileColumn(values: readonly string[]): ColumnProfile {
  const filled = values.filter((v) => v.trim() !== "");
  const lengths = filled.map((v) => v.length);
  const byValue = new Map<string, { value: string; count: number }>();
  const byPattern = new Map<string, { pattern: string; count: number; example: string }>();
  for (const value of filled) {
    const v = byValue.get(value) ?? byValue.set(value, { value, count: 0 }).get(value)!;
    v.count++;
    const pattern = shape(value);
    const p = byPattern.get(pattern) ?? byPattern.set(pattern, { pattern, count: 0, example: value }).get(pattern)!;
    p.count++;
  }
  return {
    row_count: values.length,
    empty_count: values.length - filled.length,
    distinct_count: byValue.size,
    min_length: lengths.length ? Math.min(...lengths) : null,
    avg_length: lengths.length ? Math.round((10 * lengths.reduce((a, b) => a + b, 0)) / lengths.length) / 10 : null,
    max_length: lengths.length ? Math.max(...lengths) : null,
    patterns: top(byPattern),
    top_values: top(byValue),
  };
}
