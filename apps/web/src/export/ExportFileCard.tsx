import { DownloadIcon, FileSpreadsheetIcon } from "lucide-react";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import Card from "@app/ui/components/card/Card";
import Chip from "@app/ui/components/chip/Chip";
import { Table, TableCell, TableHead, TableHeader, TableRow } from "@app/ui/components/table/Table";
import { exportUrl } from "../matching/queries";
import { EXPORT_TEXT, EXPORT_TITLE, type ExportFile } from "./files";

/** One CSV: what it holds, how many rows, its first rows, and the download. */
export function ExportFileCard({ runId, file }: { runId: string; file: ExportFile }) {
  const more = file.total - file.rows.length;
  return (
    <li>
      <Card as="section" padding="sm" className="flex flex-col gap-4 rounded-3xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <FileSpreadsheetIcon className="mt-0.5 size-5 shrink-0 text-subtle" />
            <div className="min-w-0 space-y-0.5">
              <h2 className="flex items-center gap-2 text-[13px] font-medium text-ink">
                {EXPORT_TITLE[file.kind]}
                <Chip>{file.total.toLocaleString("en")} rows</Chip>
              </h2>
              <p className="font-mono text-[12px] text-subtle">{file.filename}</p>
              <p className="text-[12px] text-muted">{EXPORT_TEXT[file.kind]}</p>
            </div>
          </div>
          <BaseButton asChild size="sm" iconLeft={<DownloadIcon />}>
            <a href={exportUrl(runId, file.kind)} download>
              Download
            </a>
          </BaseButton>
        </div>
        {file.total === 0 ? (
          <p className="text-[12px] text-subtle">No rows yet. Confirm matches on the Review page first.</p>
        ) : (
          <>
            <Table columns={`repeat(${file.names.length}, minmax(7rem, 1fr))`} className="max-h-60 flex-none">
              <TableHeader>
                {file.names.map((name) => (
                  <TableHead key={name}>{name}</TableHead>
                ))}
              </TableHeader>
              {file.rows.map((row, i) => (
                <TableRow key={i}>
                  {row.map((cell, j) => (
                    <TableCell key={j} title={cell}>
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </Table>
            {more > 0 && <p className="text-[12px] text-subtle">and {more.toLocaleString("en")} more rows in the file</p>}
          </>
        )}
      </Card>
    </li>
  );
}
