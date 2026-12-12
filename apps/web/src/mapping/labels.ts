// Labels of the mapping screen: total Record maps, so a new field or filter cannot be forgotten.
import type { Field } from "../matching/queries";

export const MAP_FIELDS: readonly Field[] = ["number", "description", "ean", "unit", "weight", "category", "vendor"];

export const FIELD_NAME: Record<Field, string> = {
  number: "Item number",
  description: "Description",
  ean: "EAN",
  unit: "Unit",
  weight: "Weight",
  category: "Category",
  vendor: "Vendor",
};

export const FIELD_HINT: Record<Field, string> = {
  number: "The article number the system knows the item by.",
  description: "What the item is called. Matching compares these texts.",
  ean: "A barcode makes a match certain.",
  unit: "The base unit, for example pieces or kilos.",
  weight: "Used to rule out items that are alike but not the same.",
  category: "The item group.",
  vendor: "Who supplies the item.",
};

export const FIELD_REQUIRED: Record<Field, boolean> = {
  number: true,
  description: true,
  ean: false,
  unit: false,
  weight: false,
  category: false,
  vendor: false,
};

export type Filter = "todo" | "done" | "all";
export const FILTERS: readonly Filter[] = ["todo", "done", "all"];
export const FILTER_LABEL: Record<Filter, string> = { todo: "To do", done: "Done", all: "All" };

export type RowSort = "field" | "name" | "attention";
export const ROW_SORTS: readonly RowSort[] = ["field", "name", "attention"];
export const SORT_LABEL: Record<RowSort, string> = {
  field: "Field order",
  name: "Field name",
  attention: "Needs attention first",
};
