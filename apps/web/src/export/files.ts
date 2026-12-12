export type ExportKind = "crosswalk" | "new_items";
export type ExportFile = { kind: ExportKind; filename: string; names: string[]; total: number; rows: string[][] };
export type ExportOverview = { run_id: string | null; status: "running" | "done" | "failed" | null; files: ExportFile[] };

export const EXPORT_TITLE: Record<ExportKind, string> = {
  crosswalk: "Crosswalk",
  new_items: "New items",
};

export const EXPORT_TEXT: Record<ExportKind, string> = {
  crosswalk: "Every confirmed pair: the old item number, the Business Central number and the match score.",
  new_items: "The items that do not exist in Business Central yet, as an import file.",
};
