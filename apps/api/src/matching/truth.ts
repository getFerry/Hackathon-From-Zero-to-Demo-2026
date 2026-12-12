// The answer key of the KTG set: two articles belong together when they share a golden_id.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseDelimited } from "./ingest";

export type Truth = Map<string, Set<string>>;
// file -> { source key: golden_ids }. One source number can belong to two articles (a duplicate ARTNR in ERP-BE).
type Xref = Map<string, Map<string, string[]>>;

export const XREF_PATH = fileURLToPath(new URL("../../../../data/ktg/antwoordsleutel/xref_artikelen.csv", import.meta.url));
// This share of the numbers in an upload must be in the key for us to recognise the upload.
const MIN_OVERLAP = 0.9;

let cached: Xref | undefined;

/** An empty map when the key does not exist. */
export function loadXref(path = XREF_PATH): Xref {
  if (path === XREF_PATH && cached) return cached;
  const byFile: Xref = new Map();
  if (existsSync(path)) {
    const [header, ...rows] = parseDelimited(readFileSync(path, "utf-8"), ",");
    const [file, key, golden] = ["bestand", "bronsleutel", "golden_id"].map((c) => header.indexOf(c));
    for (const row of rows) {
      if (row.length <= golden) continue;
      if (!byFile.has(row[file])) byFile.set(row[file], new Map());
      const keys = byFile.get(row[file])!;
      keys.set(row[key], [...(keys.get(row[key]) ?? []), row[golden]]);
    }
  }
  if (path === XREF_PATH) cached = byFile;
  return byFile;
}

function recognise(numbers: string[], xref: Xref): Map<string, string[]> | null {
  let best: Map<string, string[]> | null = null;
  let bestOverlap = 0;
  for (const keys of xref.values()) {
    const overlap = numbers.filter((n) => keys.has(n)).length;
    if (overlap > bestOverlap) [best, bestOverlap] = [keys, overlap];
  }
  return best && numbers.length && bestOverlap >= MIN_OVERLAP * numbers.length ? best : null;
}

/** Old number -> set of correct BC numbers, or null when the uploads are not in the answer key. */
export function buildTruth(oldNumbers: string[], bcNumbers: string[], xref: Xref = loadXref()): Truth | null {
  const oldGold = recognise(oldNumbers, xref);
  const bcGold = recognise(bcNumbers, xref);
  if (!oldGold || !bcGold || oldGold === bcGold) return null;
  const byGolden = new Map<string, Set<string>>();
  for (const number of bcNumbers) {
    for (const golden of bcGold.get(number) ?? []) {
      if (!byGolden.has(golden)) byGolden.set(golden, new Set());
      byGolden.get(golden)!.add(number);
    }
  }
  return new Map(
    oldNumbers.map((n) => [n, new Set((oldGold.get(n) ?? []).flatMap((golden) => [...(byGolden.get(golden) ?? [])]))]),
  );
}
