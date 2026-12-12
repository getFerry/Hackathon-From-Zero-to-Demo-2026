import type { Bucket, Decision, Field } from "./model";

export const FIELDS: Field[] = ["number", "description", "ean", "unit", "weight", "category", "vendor"];
export const REQUIRED_FIELDS: Field[] = ["number", "description"];
export const BUCKETS: Bucket[] = ["exists", "doubt", "new"];

export const FIELD_LABELS: Record<Field, string> = {
  number: "Artikelnummer", description: "Omschrijving", ean: "EAN", unit: "Eenheid",
  weight: "Gewicht", category: "Categorie", vendor: "Leverancier",
};

export const BUCKET_LABELS: Record<Bucket, string> = { exists: "Bestaat al", doubt: "Twijfel", new: "Nieuw" };

export const DECISION_LABELS: Record<Decision, string> = {
  confirm: "Bevestigd", reject: "Afgewezen", new: "Nieuw artikel",
};
