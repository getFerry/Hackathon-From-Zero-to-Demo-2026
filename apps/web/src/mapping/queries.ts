import { api } from "../lib/api";
import { useGet } from "../projects/queries";
import type { MappedUpload } from "./rows";

/** A null id fetches nothing. */
export const useMappedUpload = (uploadId: string | null) =>
  useGet<MappedUpload>(uploadId ? `/uploads/${uploadId}` : null);

/** A null field means the column fills no Business Central field. */
export const decideField = (uploadId: string, column: string, field: string | null) =>
  api<MappedUpload>(`/uploads/${uploadId}/mapping`, { method: "PUT", body: { column, field } });

export const clearField = (uploadId: string, column: string) =>
  api<MappedUpload>(`/uploads/${uploadId}/mapping`, { method: "PUT", body: { column, clear: true } });

/** Match the articles: old files against the Business Central files their columns were mapped onto. */
export const startProjectRun = (projectId: string, oldIds: string[], bcIds: string[]) =>
  api<{ run_id: string }>("/runs", {
    method: "POST",
    body: { project_id: projectId, old_upload_ids: oldIds, bc_upload_ids: bcIds },
  });

/** The automatic mapping of one file: a suggested Business Central field for every column. */
export const autoMap = (uploadId: string) => api<MappedUpload>(`/uploads/${uploadId}/auto-map`, { method: "POST" });
