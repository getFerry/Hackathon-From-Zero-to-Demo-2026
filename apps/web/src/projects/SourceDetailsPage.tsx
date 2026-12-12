import { useState } from "react";
import { Navigate, useParams } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { PageTitle } from "../components/layout/PageTitle";
import { ApiError } from "../lib/api";
import { ColumnDetail } from "./ColumnDetail";
import { DataGrid } from "./DataGrid";
import { useGet } from "./queries";
import { SIDE_LABEL, useSourceColumns, useSources, type SourceColumn } from "./sources";

type UploadDto = { upload_id: string; filename: string; rows: number };

export function SourceDetailsPage() {
  const { id = "", sourceId = "" } = useParams();
  const upload = useGet<UploadDto>(`/uploads/${sourceId}`);
  const columns = useSourceColumns(sourceId);
  const side = useSources(id).data?.find((s) => s.id === sourceId)?.side;
  const [column, setColumn] = useState<SourceColumn | null>(null);

  const sources = `/projects/${id}/sources`;
  if (upload.error instanceof ApiError && upload.error.status === 404) return <Navigate to={sources} replace />;
  if (upload.isPending || columns.isPending)
    return (
      <main className="m-auto">
        <Spinner />
      </main>
    );

  const file = upload.data;
  return (
    <main className="flex min-h-0 flex-1 flex-col gap-5.5 p-5 md:px-3 md:pt-2">
      <PageTitle back={{ href: sources, label: "Sources" }} title={file?.filename ?? "Sources"} />
      {!!(upload.error || columns.error) && <Alert tone="danger">Could not load this file.</Alert>}
      {file && columns.data && (
        <DataGrid sourceId={sourceId} columns={columns.data} total={file.rows} onColumn={setColumn} />
      )}
      {file && (
        <p className="text-[12px] text-subtle">
          {file.filename}
          {`  ·  ${file.rows.toLocaleString("en")} records`}
        </p>
      )}
      <ColumnDetail
        column={column}
        source={file ? `${side ? SIDE_LABEL[side] : "–"} · ${file.filename}` : ""}
        columnCount={columns.data?.length ?? 0}
        onClose={() => setColumn(null)}
      />
    </main>
  );
}
