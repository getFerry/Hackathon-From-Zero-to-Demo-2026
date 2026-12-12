// An article from an export, with all normalised fields the matching needs.

import * as config from "./config";
import { IngestError, type Table } from "./ingest";
import { normalizeEan, parsePack, type Pack } from "./normalize";
import { isNumber, tokenize, type Token } from "./text";

export type Article = {
  key: string;
  number: string;
  description: string;
  eanRaw: string;
  unitRaw: string;
  ean: string | null;
  unit: string | null;
  tokens: Token[];
  numbers: string[];
  pack: Pack;
  packaging: string | null;
  variants: Set<string>;
  truncated: boolean;
  /** Full brand, when the last word is a known brand. */
  brand: string | null;
  /** Visible part of the brand, also when it was abbreviated. */
  brandStem: string | null;
  /** The visible brand fragment fits more than one known brand ("Dur." = Duramat or Duraair). */
  brandAmbiguous: boolean;
};

export type ColumnMap = Record<string, string>;

const columnIndex = (table: Table, map: ColumnMap, field: string): number | null => {
  const idx = table.names.indexOf(map[field] ?? "");
  return idx === -1 ? null : idx;
};

const cell = (row: string[], idx: number | null) => (idx === null ? "" : (row[idx] ?? "").trim());

/** Are the descriptions cut off at a fixed length? Then many articles have exactly that length. */
export function detectCap(descriptions: string[]): number | null {
  const lengths = new Map<number, number>();
  for (const d of descriptions) lengths.set(d.length, (lengths.get(d.length) ?? 0) + 1);
  const frequent = [...lengths].filter(([, n]) => n >= Math.max(config.TRUNCATION_MIN_COUNT, config.TRUNCATION_SHARE * descriptions.length)).map(([l]) => l);
  if (!frequent.length) return null;
  const cap = Math.max(...frequent);
  // A cap is a peak: far more articles at that length than one above it.
  return lengths.get(cap)! > 3 * (lengths.get(cap + 1) ?? 0) ? cap : null;
}

/** Variant words; an abbreviated word ("Pre.") counts when only one variant word fits. */
function variantsOf(tokens: Token[], truncated: boolean): Set<string> {
  const found = new Set<string>();
  tokens.forEach(({ stem, abbr }, i) => {
    if (config.VARIANT_WORDS.has(stem)) found.add(stem);
    else if ((abbr || (truncated && i === tokens.length - 1)) && stem.length >= 3) {
      const fits = [...config.VARIANT_WORDS].filter((v) => v.startsWith(stem));
      if (fits.length === 1) found.add(fits[0]);
    }
  });
  return found;
}

/** Articles from a read table. `map` is field -> column name, as the frontend sends it. */
export function buildArticles(table: Table, map: ColumnMap): Article[] {
  for (const field of ["number", "description"]) {
    if (columnIndex(table, map, field) === null) throw new IngestError(`kolom voor '${field}' ontbreekt in de kolomkoppeling`);
  }
  const idx = Object.fromEntries(["number", "description", "ean", "unit"].map((f) => [f, columnIndex(table, map, f)]));
  const raws = table.rows
    .map((r) => ({ number: cell(r, idx.number), description: cell(r, idx.description), ean: cell(r, idx.ean), unit: cell(r, idx.unit) }))
    .filter((r) => r.number && r.description);
  const cap = detectCap(raws.map((r) => r.description));
  const seen = new Map<string, number>();
  return raws.map((raw) => {
    const n = (seen.get(raw.number) ?? 0) + 1;
    seen.set(raw.number, n);
    const tokens = tokenize(raw.description);
    const truncated = cap !== null && raw.description.length >= cap;
    return {
      key: n === 1 ? raw.number : `${raw.number}#${n}`,
      number: raw.number,
      description: raw.description,
      eanRaw: raw.ean,
      unitRaw: raw.unit,
      ean: normalizeEan(raw.ean)[0],
      unit: config.UNITS[raw.unit.toLowerCase().replace(/\.$/, "")] ?? null,
      tokens,
      numbers: tokens.filter((t) => isNumber(t.stem)).map((t) => t.stem),
      pack: parsePack(raw.description),
      packaging: tokens.map((t) => config.PACKAGING[t.stem]).find(Boolean) ?? null,
      variants: variantsOf(tokens, truncated),
      truncated,
      brand: null,
      brandStem: null,
      brandAmbiguous: false,
    };
  });
}

/** Brands are words that are often the last word of a description. */
export function findBrands(...groups: Article[][]): Set<string> {
  const notBrands = new Set([
    ...config.VARIANT_WORDS, ...Object.keys(config.PACKAGING), ...Object.keys(config.SYNONYMS), ...Object.keys(config.UNITS),
  ]);
  const lastWords = new Map<string, number>();
  for (const articles of groups) {
    for (const a of articles) {
      const last = a.tokens.at(-1);
      if (last && !last.abbr && !a.truncated && /^[a-z]+$/.test(last.stem) && last.stem.length >= config.BRAND_MIN_LEN) {
        lastWords.set(last.stem, (lastWords.get(last.stem) ?? 0) + 1);
      }
    }
  }
  return new Set([...lastWords].filter(([w, n]) => n >= config.BRAND_MIN_FREQ && !notBrands.has(w)).map(([w]) => w));
}

export function assignBrands(articles: Article[], brands: Set<string>): void {
  const prefixCount = new Map<string, number>();
  for (const b of brands) {
    for (let n = 3; n <= b.length; n++) prefixCount.set(b.slice(0, n), (prefixCount.get(b.slice(0, n)) ?? 0) + 1);
  }
  for (const a of articles) {
    const last = a.tokens.at(-1);
    if (!last) continue;
    if (brands.has(last.stem)) {
      a.brand = a.brandStem = last.stem;
    } else if (prefixCount.has(last.stem) && (last.abbr || a.truncated)) {
      a.brandStem = last.stem;
      a.brandAmbiguous = prefixCount.get(last.stem)! > 1;
    }
  }
}
