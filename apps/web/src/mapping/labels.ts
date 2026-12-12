// Labels of the mapping screen: total Record maps, so a new filter, sort or mode cannot be forgotten.

export type Filter = "todo" | "done" | "all";
export const FILTERS: readonly Filter[] = ["todo", "done", "all"];
export const FILTER_LABEL: Record<Filter, string> = { todo: "To do", done: "Done", all: "All" };

export type RowSort = "file" | "name" | "attention";
export const ROW_SORTS: readonly RowSort[] = ["file", "name", "attention"];
export const SORT_LABEL: Record<RowSort, string> = {
  file: "File order",
  name: "Column name",
  attention: "Needs attention first",
};

export type MatchMode = "current" | "all";
export const MODES: readonly MatchMode[] = ["current", "all"];
export const MODE_LABEL: Record<MatchMode, string> = { current: "Current file", all: "All files" };
export const MODE_TEXT: Record<MatchMode, string> = {
  current: "Only the file you are looking at.",
  all: "Every old ERP file of the project, one after the other.",
};

export type Confidence = "high" | "check" | "low";
export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  high: "Sure",
  check: "Check this suggestion",
  low: "Unsure",
};
export const CONFIDENCE_DOT: Record<Confidence, string> = { high: "bg-success", check: "bg-warn", low: "bg-danger" };
export const confidenceOf = (score: number): Confidence => (score >= 0.8 ? "high" : score >= 0.65 ? "check" : "low");
