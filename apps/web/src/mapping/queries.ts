import { api } from "../lib/api";
import { useGet } from "../projects/queries";
import type { Field } from "../matching/queries";
import type { MappedUpload } from "./rows";

/** A null id fetches nothing. */
export const useMappedUpload = (uploadId: string | null) =>
  useGet<MappedUpload>(uploadId ? `/uploads/${uploadId}` : null);

export const decideField = (uploadId: string, field: Field, column: string | null) =>
  api<MappedUpload>(`/uploads/${uploadId}/mapping`, { method: "PUT", body: { field, column } });

export const clearField = (uploadId: string, field: Field) =>
  api<MappedUpload>(`/uploads/${uploadId}/mapping`, { method: "PUT", body: { field, clear: true } });

/** A run from files named by id: each file's columns come from what was decided about it. */
export const startRunWith = (body: { old_upload_ids: string[]; bc_upload_ids: string[]; project_id: string }) =>
  api<{ run_id: string }>("/runs", { method: "POST", body });
