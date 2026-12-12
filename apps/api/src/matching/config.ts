// Weights and thresholds. The matching logic only reads from here.

// Weighted mix. A component that cannot be determined drops out and the rest rescales.
export const WEIGHTS = { ean: 0.4, pack: 0.1, text: 0.25, vendorArticle: 0.15, weight: 0.05, price: 0.05, embedding: 0.02 } as const;
export const TEXT_MIX = { coverage: 0.6, fuzzy: 0.4 } as const;

// Buckets
export const EXISTS_MIN_SCORE = 0.9; // below this score never "exists"
export const EXISTS_EAN_MIN_TEXT = 0.55; // equal EAN, but the text must fit at least a little
export const EXISTS_TEXT_ONLY_MIN = 0.93; // without EAN evidence the text has to be strong by itself
export const NEW_BELOW = 0.45; // best candidate below this: no credible candidate
export const VETO_CAP = 0.89; // a vetoed candidate never reaches the exists threshold
export const NEEDS_EAN_WHEN_UNCLEAR = true; // truncated text or an ambiguous brand proves too little without EAN

// Candidates
export const TOP_K = 5;
export const PRESELECT = 40; // candidates from the index that the fuzzy score reorders
export const ROUTE_KEYS = 6; // rarest index keys of an old article used for the search
export const MAX_POSTING = 2500; // keys in more BC articles than this do not help searching
export const EMBEDDING_TOP_K = 30;

// If this share of the articles has exactly the maximum length, that length is a truncation limit.
export const TRUNCATION_SHARE = 0.02;
export const TRUNCATION_MIN_COUNT = 20; // and at least this many, so a small upload never looks truncated
// A word that is this often the last word of a description is a brand.
export const BRAND_MIN_FREQ = 15;
export const BRAND_MIN_LEN = 4;

export const VARIANT_WORDS: ReadonlySet<string> = new Set([
  "zero", "light", "lite", "max", "diet", "classic", "original", "sugarfree", "decaf", "bio",
  "basic", "pro", "plus", "eco", "premium", "compact", "standaard", "comfort", "ultra",
]);

// Lookup tables without a prototype, so a word like "constructor" is not a key.
const table = (entries: Record<string, string>): Readonly<Record<string, string>> =>
  Object.assign(Object.create(null), entries);

// Packaging types: synonym -> fixed name.
export const PACKAGING = table({
  blik: "blik", blikje: "blik", blikken: "blik", can: "blik",
  fles: "fles", flesje: "fles", pet: "fles",
  tray: "tray", krat: "krat", doos: "doos", ds: "doos", box: "doos",
  rol: "rol", zak: "zak", emmer: "emmer", set: "set", pak: "pak",
});

// Make words and units uniform.
export const SYNONYMS = table({
  ltr: "l", liter: "l", mtr: "m", meter: "m", stuks: "stuk", st: "stuk", pcs: "stuk", gram: "g", gr: "g",
});
export const UNITS = table({
  st: "ST", stuk: "ST", stuks: "ST", pce: "ST", pc: "ST", ea: "ST",
  m: "M", mtr: "M", meter: "M", ds: "DS", doos: "DS", set: "SET",
  kg: "KG", l: "L", ltr: "L",
});
