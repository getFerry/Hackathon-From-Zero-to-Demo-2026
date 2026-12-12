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

/** The automatic mapping of one file: a suggested Business Central field for every column. */
export const autoMap = (uploadId: string) => api<MappedUpload>(`/uploads/${uploadId}/auto-map`, { method: "POST" });
