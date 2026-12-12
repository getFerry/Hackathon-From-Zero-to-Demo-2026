// Small builders for the tests.

import { buildArticles, type Article } from "./article";
import type { Table } from "./ingest";

export const COLUMNS = { number: "nr", description: "omschr", ean: "ean", unit: "eenh" };

export const tableOf = (rows: string[][]): Table => ({
  names: ["nr", "omschr", "ean", "eenh"],
  rows,
  encoding: "utf-8",
  delimiter: ";",
  report: {},
});

/** Articles from [number, description, ean?, unit?] rows. */
export const articlesOf = (...rows: [string, string, string?, string?][]): Article[] =>
  buildArticles(tableOf(rows.map(([nr, desc, ean = "", unit = "ST"]) => [nr, desc, ean, unit])), COLUMNS);

/** A valid EAN-13 from 12 digits. */
export function ean13(prefix12: string): string {
  const sum = [...prefix12].reduce((total, d, i) => total + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return prefix12 + ((10 - (sum % 10)) % 10);
}
