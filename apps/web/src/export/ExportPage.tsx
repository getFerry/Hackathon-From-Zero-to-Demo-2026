import { DownloadIcon, FileDownIcon } from "lucide-react";
import { Link, useParams } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { PageTitle } from "../components/layout/PageTitle";
import { exportUrl } from "../matching/queries";
import { useGet } from "../projects/queries";
import { ExportFileCard } from "./ExportFileCard";
import type { ExportOverview } from "./files";

export function ExportPage() {
  const { id = "" } = useParams();
  const { data, error, isPending } = useGet<ExportOverview>(`/exports?project=${id}`);
  const files = data?.files ?? [];

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-5.5 overflow-y-auto p-5 md:px-3 md:pt-2">
      <PageTitle
        title="Export"
        description="The files with all formatted rows, ready for Business Central."
        actions={
          data?.run_id &&
          files.length > 0 && (
            <>
              {files.map((file) => (
                <BaseButton key={file.kind} asChild variant="secondary" size="sm" iconLeft={<DownloadIcon />}>
                  <a href={exportUrl(data.run_id!, file.kind)} download>
                    {file.filename}
                  </a>
                </BaseButton>
              ))}
            </>
          )
        }
      />

      {!!error && <Alert tone="danger">Could not load the exports.</Alert>}
      {isPending && (
        <div className="m-auto">
          <Spinner />
        </div>
      )}
      {data && files.length === 0 && (
        <EmptyFallback
          size="lg"
          icon={<FileDownIcon />}
          title={data.run_id ? "The matching is still running" : "Nothing to export yet"}
          description={
            data.run_id
              ? "The files appear here as soon as the matching is done."
              : "Map your columns and start the matching. The result shows up here."
          }
          action={
            !data.run_id && (
              <BaseButton asChild variant="secondary">
                <Link to={`/projects/${id}/mapping`}>Go to mapping</Link>
              </BaseButton>
            )
          }
        />
      )}
      {data?.run_id && files.length > 0 && (
        <ul className="flex flex-col gap-4">
          {files.map((file) => (
            <ExportFileCard key={file.kind} runId={data.run_id!} file={file} />
          ))}
        </ul>
      )}
    </main>
  );
}
