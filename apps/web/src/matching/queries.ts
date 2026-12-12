// All API calls and data hooks of the matching feature, in the shapes of docs/CONTRACT.md.
import { useEffect, useState } from "react";
import { api } from "../lib/api";

export type Field = "number" | "description" | "ean" | "unit" | "weight" | "category" | "vendor" | "vendor_article" | "price" | "price_unit";
export type Bucket = "exists" | "doubt" | "new";
export type Decision = "confirm" | "reject" | "new";
export type JudgeAdvice = { recommendation: "match" | "geen_match" | "twijfel"; bc_no: string | null; explanation: string };
export type ColumnMap = Partial<Record<Field, string>>;
export type Side = "old" | "bc";

export type UploadColumn = { name: string; samples: string[]; suggested_field: Field | null };
export type IngestReport = {
  blank_rows: number;
  title_rows: number;
  page_lines: number;
  repeated_headers: number;
  total_rows: number;
  padded_rows: number;
  overflow_rows: number;
  empty_columns: number;
  mojibake_fixed: boolean;
  sheet?: string;
  sheets?: string[];
};
export type UploadInfo = {
  upload_id: string;
  filename: string;
  encoding: string;
  delimiter: string | null;
  rows: number;
  columns: UploadColumn[];
  report: IngestReport;
};
export type Preview = { names: string[]; rows: string[][] };
export type ReparseOptions = { encoding?: string; delimiter?: string };

export type Candidate = {
  bc_no: string;
  description: string;
  ean: string | null;
  score: number;
  reasons: string[];
  vetoes: string[];
};
export type OldArticle = { number: string; description: string; ean: string | null; unit: string | null };
export type Item = {
  old_key: string;
  old: OldArticle;
  bucket: Bucket;
  score: number;
  explanation: string;
  judge_advice?: JudgeAdvice;
  decision: Decision | null;
  decision_bc_no?: string | null;
  candidates: Candidate[];
};
export type Results = { total: number; items: Item[] };
export type RunStatus = {
  status: "running" | "done" | "failed";
  progress: number;
  counts: Record<Bucket, number>;
  error?: string;
  /** Optional steps that were skipped (embeddings, DeepSeek advice); the result is still valid. */
  warnings?: string[];
};
/** Precision, recall and wrong_auto are null for uploads that are not in the answer key. */
export type Metrics = {
  precision: number | null;
  recall: number | null;
  wrong_auto: number | null;
  review_share: number;
  seconds: number;
  tokens: number;
};

// --- calls ---

export function uploadFile(side: Side, file: File) {
  const body = new FormData();
  body.append("file", file);
  return api<UploadInfo>(`/upload?side=${side}`, { method: "POST", body });
}

export const reparse = (uploadId: string, body: ReparseOptions) =>
  api<UploadInfo>(`/uploads/${uploadId}/reparse`, { method: "POST", body });

export const startRun = (body: {
  old_upload_id: string;
  bc_upload_id: string;
  project_id?: string;
  column_map: { old: ColumnMap; bc: ColumnMap };
}) => api<{ run_id: string }>("/runs", { method: "POST", body });

export const decide = (runId: string, body: { old_key: string; decision: Decision | "undo"; bc_no?: string }) =>
  api<{ ok: true }>(`/runs/${runId}/decide`, { method: "POST", body });

export const bulkConfirm = (runId: string, bucket: Bucket, minScore: number) =>
  api<{ affected: number }>(`/runs/${runId}/bulk`, { method: "POST", body: { bucket, min_score: minScore } });

/** A plain link: the browser sends the session cookie, and the response is a file download. */
export const exportUrl = (runId: string, kind: "crosswalk" | "new_items") => `/api/runs/${runId}/export?kind=${kind}`;

// --- hooks ---

const POLL_MS = 1000;
const isRunning = (status: RunStatus) => status.status === "running";

type QueryState<T> = { path: string | null; data?: T; error?: unknown };

/**
 * Fetches `path` (null = do not fetch). A new `version` fetches again and keeps the old data on screen
 * meanwhile, so a list does not flash after every decision. `pollWhile` keeps fetching while it is true.
 */
function useQuery<T>(path: string | null, version = 0, pollWhile?: (data: T) => boolean) {
  const [state, setState] = useState<QueryState<T>>({ path });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (path === null) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    api<T>(path).then(
      (data) => {
        if (!live) return;
        setState({ path, data });
        if (pollWhile?.(data)) timer = setTimeout(() => setTick((n) => n + 1), POLL_MS);
      },
      (error) => live && setState({ path, error }),
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [path, version, tick, pollWhile]);
  const current = state.path === path ? state : { path };
  return { data: current.data, error: current.error, isPending: path !== null && !current.data && !current.error };
}

export const usePreview = (uploadId: string | null, version: number) =>
  useQuery<Preview>(uploadId ? `/uploads/${uploadId}/preview?limit=5` : null, version);

export const useRunStatus = (runId: string, version: number) =>
  useQuery<RunStatus>(`/runs/${runId}`, version, isRunning);

/** The first 1000 per bucket: enough to review, and the bulk preview counts from these. */
export const useResults = (runId: string, bucket: Bucket, version: number) =>
  useQuery<Results>(`/runs/${runId}/results?bucket=${bucket}&limit=1000`, version);

export const useMetrics = (runId: string, version: number) => useQuery<Metrics>(`/runs/${runId}/metrics`, version);
