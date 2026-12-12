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
  vendorArticle: string | null;
  weightKg: number | null;
  pricePerUnit: number | null;
  priceUnitSpecified: boolean;
  embeddingHash: string | null;
  embedding: Float32Array | null;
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

function parseNumeric(value: string): number | null {
  const cleaned = value.replace(/[^\d,.-]/g, "");
  if (!cleaned || !/\d/.test(cleaned)) return null;
  const decimal = cleaned.includes(",") && cleaned.includes(".")
    ? (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".") ? cleaned.replaceAll(".", "").replace(",", ".") : cleaned.replaceAll(",", ""))
    : cleaned.replace(",", ".");
  const number = Number(decimal);
  return Number.isFinite(number) ? number : null;
}

function weightFactor(name: string, values: string[]): number {
  const header = name.toLowerCase();
  if (/\bkg\b|kilogram/.test(header)) return 1;
  if (/gram|\(g\)|\bg\b/.test(header)) return 0.001;
  const known = values.map(parseNumeric).filter((n): n is number => n !== null && n > 0).sort((a, b) => a - b);
  return known.length && known[Math.floor(known.length / 2)] > 20 ? 0.001 : 1;
}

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
  const idx = Object.fromEntries(["number", "description", "ean", "unit", "vendor_article", "weight", "price", "price_unit"].map((f) => [f, columnIndex(table, map, f)]));
  const weightIndex = idx.weight as number | null;
  const weightScale = weightIndex === null ? 1 : weightFactor(table.names[weightIndex], table.rows.map((r) => cell(r, weightIndex)));
  const raws = table.rows
    .map((r) => ({ number: cell(r, idx.number), description: cell(r, idx.description), ean: cell(r, idx.ean), unit: cell(r, idx.unit), vendorArticle: cell(r, idx.vendor_article), weight: cell(r, idx.weight), price: cell(r, idx.price), priceUnit: cell(r, idx.price_unit) }))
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
      vendorArticle: raw.vendorArticle.toLocaleLowerCase().replace(/\s+/g, " ").replace(/^0+(?=\d)/, "").length >= 3 ? raw.vendorArticle.toLocaleLowerCase().replace(/\s+/g, " ") : null,
      weightKg: (parseNumeric(raw.weight) ?? 0) > 0 ? parseNumeric(raw.weight)! * weightScale : null,
      pricePerUnit: (parseNumeric(raw.price) ?? 0) > 0 ? parseNumeric(raw.price)! / Math.max(parseNumeric(raw.priceUnit) ?? 1, 1) : null,
      priceUnitSpecified: Boolean(raw.priceUnit && parseNumeric(raw.priceUnit)),
      embeddingHash: null,
      embedding: null,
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
