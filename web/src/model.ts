// Alle API-calls en alle data-hooks. Componenten halen data alleen via de hooks hieronder,
// zodat elke resource één cache-sleutel heeft (SWR ontdubbelt dan de requests).
import useSWR, { mutate } from "swr";

export type Field = "number" | "description" | "ean" | "unit" | "weight" | "category" | "vendor";
export type Bucket = "exists" | "doubt" | "new";
export type Decision = "confirm" | "reject" | "new";
export type ColumnMap = Partial<Record<Field, string>>;

export type UploadColumn = { name: string; samples: string[]; suggested_field: Field | null };
export type IngestReport = {
  blank_rows: number; title_rows: number; page_lines: number; repeated_headers: number;
  total_rows: number; padded_rows: number; overflow_rows: number; empty_columns: number;
  mojibake_fixed: boolean; sheet?: string; sheets?: string[];
};
export type UploadInfo = {
  upload_id: string; filename: string; encoding: string; delimiter: string | null;
  rows: number; columns: UploadColumn[]; report: IngestReport;
};
export type Preview = { names: string[]; rows: string[][] };
export type ReparseOptions = { encoding?: string; delimiter?: string; has_header?: boolean };

export type Candidate = {
  bc_no: string; description: string; ean: string | null; score: number; reasons: string[]; vetoes: string[];
};
export type OldArticle = { number: string; description: string; ean: string | null; unit: string | null };
export type Item = {
  old_key: string; old: OldArticle; bucket: Bucket; score: number; explanation: string;
  decision: Decision | null; decision_bc_no?: string | null; candidates: Candidate[];
};
export type Results = { total: number; items: Item[] };
export type RunStatus = { status: "running" | "done" | "failed"; progress: number; counts: Record<Bucket, number> };
export type Metrics = {
  precision: number; recall: number; wrong_auto: number; review_share: number; seconds: number; tokens: number;
};
export type DecisionRequest = { old_key: string; decision: Decision | "undo"; bc_no?: string };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(typeof body?.detail === "string" ? body.detail : "Er ging iets mis");
  }
  return res.json();
}

function post<T>(url: string, body: unknown): Promise<T> {
  return request<T>(url, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}

// --- uploads ---

export function uploadFile(side: "old" | "bc", file: File): Promise<UploadInfo> {
  const body = new FormData();
  body.append("file", file);
  return request<UploadInfo>(`/api/upload?side=${side}`, { method: "POST", body });
}

const previewKey = (uploadId: string) => `/api/uploads/${uploadId}/preview?limit=5`;

export async function reparse(uploadId: string, options: ReparseOptions): Promise<UploadInfo> {
  const info = await post<UploadInfo>(`/api/uploads/${uploadId}/reparse`, options);
  await mutate(previewKey(uploadId));
  return info;
}

export function usePreview(uploadId: string | null) {
  return useSWR<Preview>(uploadId ? previewKey(uploadId) : null, request);
}

// --- runs ---

export function startRun(body: {
  old_upload_id: string; bc_upload_id: string; column_map: { old: ColumnMap; bc: ColumnMap };
}): Promise<{ run_id: string }> {
  return post("/api/runs", body);
}

export function postDecision(runId: string, body: DecisionRequest): Promise<{ ok: true }> {
  return post(`/api/runs/${runId}/decide`, body);
}

export function bulkConfirm(runId: string, bucket: Bucket, minScore: number): Promise<{ affected: number }> {
  return post(`/api/runs/${runId}/bulk`, { bucket, min_score: minScore });
}

export const exportUrl = (runId: string, kind: "crosswalk" | "new_items") =>
  `/api/runs/${runId}/export?kind=${kind}`;

/** Na een beslissing: alles van deze run opnieuw ophalen (tellers, lijsten, metingen). */
export function refreshRun(runId: string) {
  return mutate((key) => typeof key === "string" && key.startsWith(`/api/runs/${runId}`));
}

export function useRunStatus(runId: string | null) {
  return useSWR<RunStatus>(runId ? `/api/runs/${runId}` : null, request, {
    refreshInterval: (latest) => (latest === undefined || latest.status === "running" ? 1000 : 0),
  });
}

export function useResults(runId: string | null, bucket: Bucket) {
  return useSWR<Results>(runId ? `/api/runs/${runId}/results?bucket=${bucket}&limit=200` : null, request);
}

export function useMetrics(runId: string | null) {
  return useSWR<Metrics>(runId ? `/api/runs/${runId}/metrics` : null, request);
}
