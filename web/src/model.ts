// Alle API-calls en alle data-hooks. Componenten halen data alleen via de hooks hieronder,
// zodat elke resource één query-sleutel heeft (React Query ontdubbelt dan de requests).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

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

const previewKey = (uploadId: string) => ["uploads", uploadId, "preview"] as const;
const runKey = (runId: string) => ["runs", runId] as const;

export function useUploadFile(side: "old" | "bc") {
  return useMutation({
    mutationFn: (file: File) => {
      const body = new FormData();
      body.append("file", file);
      return request<UploadInfo>(`/api/upload?side=${side}`, { method: "POST", body });
    },
  });
}

export function useReparse(uploadId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (options: ReparseOptions) => post<UploadInfo>(`/api/uploads/${uploadId}/reparse`, options),
    onSuccess: () => client.invalidateQueries({ queryKey: previewKey(uploadId) }),
  });
}

export function usePreview(uploadId: string | null) {
  return useQuery({
    queryKey: previewKey(uploadId ?? ""),
    queryFn: () => request<Preview>(`/api/uploads/${uploadId}/preview?limit=5`),
    enabled: uploadId !== null,
  });
}

// --- runs ---

export function useStartRun() {
  return useMutation({
    mutationFn: (body: {
      old_upload_id: string; bc_upload_id: string; column_map: { old: ColumnMap; bc: ColumnMap };
    }) => post<{ run_id: string }>("/api/runs", body),
  });
}

/** Na een beslissing: alles van deze run opnieuw ophalen (tellers, lijsten, metingen). */
function useRunMutation<V, R>(runId: string, mutationFn: (variables: V) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => client.invalidateQueries({ queryKey: runKey(runId) }) });
}

export function useDecide(runId: string) {
  return useRunMutation(runId, (body: DecisionRequest) => post<{ ok: true }>(`/api/runs/${runId}/decide`, body));
}

export function useBulkConfirm(runId: string) {
  return useRunMutation(runId, (v: { bucket: Bucket; minScore: number }) =>
    post<{ affected: number }>(`/api/runs/${runId}/bulk`, { bucket: v.bucket, min_score: v.minScore }));
}

export const exportUrl = (runId: string, kind: "crosswalk" | "new_items") =>
  `/api/runs/${runId}/export?kind=${kind}`;

export function useRunStatus(runId: string | null) {
  return useQuery({
    queryKey: [...runKey(runId ?? ""), "status"],
    queryFn: () => request<RunStatus>(`/api/runs/${runId}`),
    enabled: runId !== null,
    refetchInterval: (query) => (query.state.data === undefined || query.state.data.status === "running" ? 1000 : false),
  });
}

export function useResults(runId: string | null, bucket: Bucket) {
  return useQuery({
    queryKey: [...runKey(runId ?? ""), "results", bucket],
    queryFn: () => request<Results>(`/api/runs/${runId}/results?bucket=${bucket}&limit=200`),
    enabled: runId !== null,
  });
}

export function useMetrics(runId: string | null) {
  return useQuery({
    queryKey: [...runKey(runId ?? ""), "metrics"],
    queryFn: () => request<Metrics>(`/api/runs/${runId}/metrics`),
    enabled: runId !== null,
  });
}
