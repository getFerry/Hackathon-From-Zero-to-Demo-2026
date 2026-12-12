import { Alert } from "@app/ui/components/alert/Alert";
import Card from "@app/ui/components/card/Card";
import { Select, type SelectOption } from "@app/ui/components/select/Select";
import { useState } from "react";
import { DropZone } from "./DropZone";
import { errorMessage, formatCount, reportLines } from "./format";
import {
  DELIMITER_CHOICES,
  DELIMITER_LABELS,
  ENCODING_CHOICES,
  ENCODING_LABELS,
  type DelimiterChoice,
  type EncodingChoice,
} from "./labels";
import { PreviewTable } from "./PreviewTable";
import { reparse, uploadFile, usePreview, type Side, type UploadInfo } from "./queries";

const ENCODING_OPTIONS: SelectOption<EncodingChoice>[] = ENCODING_CHOICES.map((value) => ({
  value,
  label: ENCODING_LABELS[value],
}));
const DELIMITER_OPTIONS: SelectOption<DelimiterChoice>[] = DELIMITER_CHOICES.map((value) => ({
  value,
  label: DELIMITER_LABELS[value],
}));

interface UploadSideProps {
  side: Side;
  title: string;
  info: UploadInfo | null;
  onInfo: (info: UploadInfo) => void;
}

/** One of the two uploads: pick a file, see what was cleaned up, correct the reading if it went wrong. */
export function UploadSide({ side, title, info, onInfo }: UploadSideProps) {
  const [previewVersion, setPreviewVersion] = useState(0);
  const { data: preview } = usePreview(info?.upload_id ?? null, previewVersion);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [encoding, setEncoding] = useState<EncodingChoice>("auto");
  const [delimiter, setDelimiter] = useState<DelimiterChoice>("auto");

  async function run(action: () => Promise<UploadInfo>) {
    setBusy(true);
    setError(null);
    try {
      onInfo(await action());
      setPreviewVersion((n) => n + 1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function pickFile(file: File) {
    setEncoding("auto");
    setDelimiter("auto");
    return run(() => uploadFile(side, file));
  }

  function changeParse(next: { encoding: EncodingChoice; delimiter: DelimiterChoice }) {
    setEncoding(next.encoding);
    setDelimiter(next.delimiter);
    if (!info) return;
    void run(() =>
      reparse(info.upload_id, {
        encoding: next.encoding === "auto" ? undefined : next.encoding,
        delimiter: next.delimiter === "auto" ? undefined : next.delimiter,
      }),
    );
  }

  const lines = info ? reportLines(info.report) : [];
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="text-[13px] font-semibold tracking-tight">{title}</h2>
      <DropZone
        title={busy ? "Bezig met inlezen…" : info ? "Ander bestand kiezen" : `Bestand voor ${title}`}
        hint="Sleep een bestand hierheen of klik om te kiezen (csv, txt of xlsx)"
        accept=".csv,.txt,.tsv,.xlsx"
        onFile={pickFile}
      />
      {error && <Alert tone="danger">{error}</Alert>}
      {info && (
        <Card padding="sm" className="flex flex-col gap-3 rounded-3xl">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-ink">{info.filename}</p>
            <p className="text-[12px] text-muted">
              {formatCount(info.rows)} rijen · {info.columns.length} kolommen
            </p>
          </div>
          {lines.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-[12px] text-muted">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
          {info.delimiter !== null && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] text-muted">Verkeerd ingelezen?</span>
              <Select
                label="Tekenset"
                size="sm"
                value={encoding}
                options={ENCODING_OPTIONS}
                placeholder={`Tekenset: ${info.encoding}`}
                onChange={(next) => changeParse({ encoding: next, delimiter })}
              />
              {info.delimiter !== "fixed" && (
                <Select
                  label="Scheidingsteken"
                  size="sm"
                  value={delimiter}
                  options={DELIMITER_OPTIONS}
                  placeholder="Scheiding"
                  onChange={(next) => changeParse({ encoding, delimiter: next })}
                />
              )}
            </div>
          )}
          {preview && <PreviewTable names={preview.names} rows={preview.rows} />}
        </Card>
      )}
    </section>
  );
}
