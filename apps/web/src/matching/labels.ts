// Labels and look-ups of the matching screens: total Record maps, so a new enum value cannot be forgotten.
import type { Bucket, Decision, Field } from "./queries";

export const FIELDS: readonly Field[] = ["number", "description", "ean", "unit", "weight", "category", "vendor", "vendor_article", "price", "price_unit"];
export const BUCKETS: readonly Bucket[] = ["exists", "doubt", "new"];

export const FIELD_LABELS: Record<Field, string> = {
  number: "Artikelnummer",
  description: "Omschrijving",
  ean: "EAN",
  unit: "Eenheid",
  weight: "Gewicht",
  category: "Categorie",
  vendor: "Leverancier",
  vendor_article: "Leveranciersartikelnummer",
  price: "Verkoopprijs",
  price_unit: "Prijs per (aantal)",
};

export const FIELD_REQUIRED: Record<Field, boolean> = {
  number: true,
  description: true,
  ean: false,
  unit: false,
  weight: false,
  category: false,
  vendor: false,
  vendor_article: false,
  price: false,
  price_unit: false,
};

export const BUCKET_LABELS: Record<Bucket, string> = { exists: "Bestaat al", doubt: "Twijfel", new: "Nieuw" };
export const BUCKET_BAR: Record<Bucket, string> = { exists: "bg-success", doubt: "bg-warn", new: "bg-faint" };
export const BUCKET_HINT: Record<Bucket, string> = {
  exists: "match is zeker",
  doubt: "kijk even na",
  new: "staan nog niet in Business Central",
};
export const BUCKET_EMPTY: Record<Bucket, string> = {
  exists: "Geen artikelen gevonden die al in Business Central staan.",
  doubt: "Niets om na te kijken. Alles is zeker of nieuw.",
  new: "Geen nieuwe artikelen: alles heeft een kandidaat.",
};

/** The order of the buttons on a row. */
export const DECISIONS: readonly Decision[] = ["reject", "confirm", "new"];
export const DECISION_LABELS: Record<Decision, string> = {
  confirm: "Juiste match",
  reject: "Foute match",
  new: "Nieuw artikel",
};
export const DECISION_BUTTON_IDLE: Record<Decision, string> = {
  reject: "text-danger hover:bg-danger-soft",
  confirm: "text-success hover:bg-success-soft",
  new: "text-accent-ink hover:bg-accent-soft",
};
export const DECISION_BUTTON_ACTIVE: Record<Decision, string> = {
  reject: "border-danger-line bg-danger-soft text-danger",
  confirm: "border-success-line bg-success-soft text-success",
  new: "border-accent-line bg-accent-soft text-accent-ink",
};

export type Step = "upload" | "mapping" | "results";
export const STEPS: readonly Step[] = ["upload", "mapping", "results"];
export const STEP_LABELS: Record<Step, string> = { upload: "Bestanden", mapping: "Kolommen", results: "Resultaten" };

export type EncodingChoice = "auto" | "utf-8" | "cp1252" | "iso-8859-15" | "utf-16" | "cp850";
export const ENCODING_CHOICES: readonly EncodingChoice[] = ["auto", "utf-8", "cp1252", "iso-8859-15", "utf-16", "cp850"];
export const ENCODING_LABELS: Record<EncodingChoice, string> = {
  auto: "Tekenset: automatisch",
  "utf-8": "UTF-8",
  cp1252: "Windows (cp1252)",
  "iso-8859-15": "ISO-8859-15",
  "utf-16": "UTF-16",
  cp850: "DOS (cp850)",
};

export type DelimiterChoice = "auto" | ";" | "\t" | "," | "|";
export const DELIMITER_CHOICES: readonly DelimiterChoice[] = ["auto", ";", "\t", ",", "|"];
export const DELIMITER_LABELS: Record<DelimiterChoice, string> = {
  auto: "Scheiding: automatisch",
  ";": "Puntkomma",
  "\t": "Tab",
  ",": "Komma",
  "|": "Streepje",
};
