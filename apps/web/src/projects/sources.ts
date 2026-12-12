import { api, ApiError } from "../lib/api";
import { useGet } from "./queries";

export type SourceSide = "old" | "bc";
export type SourceDto = {
  id: string;
  filename: string;
  side: SourceSide;
  rows: number;
  size_bytes: number;
  encoding: string;
  delimiter: string | null;
  to_check: number;
  /** Columns of this old file decided, the ones suggested, and how many columns it has. */
  decided: number;
  suggested: number;
  fields_total: number;
  created_at: string;
};

export const SIDES: readonly SourceSide[] = ["old", "bc"];
export const SIDE_LABEL: Record<SourceSide, string> = { old: "Old ERP", bc: "Business Central" };
export const SIDE_HINT: Record<SourceSide, string> = {
  old: "The article export from the system you are leaving.",
  bc: "The item list from Business Central.",
};

export const ACCEPT = ".csv,.txt,.tsv,.xlsx";
export const acceptable = (file: File) => /\.(csv|txt|tsv|xlsx)$/i.test(file.name);

/** Guess the side from a file name; empty when it says nothing. */
export const guessSide = (name: string): SourceSide | "" =>
  /\b(bc|business.?central|items?)\b/i.test(name) ? "bc" : /(old|oud|erp|artikel)/i.test(name) ? "old" : "";

export const useSources = (projectId: string) => useGet<SourceDto[]>(`/sources?project=${projectId}`);

export async function uploadSource(projectId: string, side: SourceSide, file: File) {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(`/api/upload?side=${side}&project=${projectId}`, {
    method: "POST",
    body,
    credentials: "include",
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({ message: "Could not read this file" }));
    throw new ApiError(response.status, problem);
  }
}

export const deleteSource = (id: string) => api<void>(`/uploads/${id}`, { method: "DELETE" });

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const SOURCE_FILTERS = ["all", "check"] as const;
export type SourceFilter = (typeof SOURCE_FILTERS)[number];
export const FILTER_LABEL: Record<SourceFilter, string> = { all: "All", check: "To check" };

export const SOURCE_SORTS = ["newest", "oldest", "name", "size"] as const;
export type SourceSort = (typeof SOURCE_SORTS)[number];
export const SORT_LABEL: Record<SourceSort, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  name: "Name (A–Z)",
  size: "Largest first",
};

const COMPARE: Record<SourceSort, (a: SourceDto, b: SourceDto) => number> = {
  newest: (a, b) => b.created_at.localeCompare(a.created_at),
  oldest: (a, b) => a.created_at.localeCompare(b.created_at),
  name: (a, b) => a.filename.localeCompare(b.filename, undefined, { numeric: true }),
  size: (a, b) => b.size_bytes - a.size_bytes,
};

const MATCH: Record<SourceFilter, (source: SourceDto) => boolean> = {
  all: () => true,
  check: (source) => source.to_check > 0,
};

export function filterSources(sources: SourceDto[], filter: SourceFilter, search: string, sort: SourceSort) {
  const term = search.trim().toLowerCase();
  return sources.filter((s) => MATCH[filter](s) && s.filename.toLowerCase().includes(term)).sort(COMPARE[sort]);
}

/** "2 files · 3,128 rows" */
export function groupLine(sources: SourceDto[]): string {
  if (sources.length === 0) return "No files";
  const rows = sources.reduce((sum, s) => sum + s.rows, 0);
  return `${sources.length} ${sources.length === 1 ? "file" : "files"} · ${rows.toLocaleString("en")} rows`;
}
