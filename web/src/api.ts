export type UploadColumn = { name: string; samples: string[]; suggested_field: string | null };
export type UploadInfo = {
  upload_id: string; filename: string; encoding: string; delimiter: string | null;
  rows: number; columns: UploadColumn[];
};

export async function uploadFile(side: "old" | "bc", file: File): Promise<UploadInfo> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(`/api/upload?side=${side}`, { method: "POST", body });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail ?? "Upload mislukt");
  return res.json();
}
