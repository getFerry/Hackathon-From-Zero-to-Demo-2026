import { useState } from "react";
import { type UploadInfo, usePreview, useReparse, useUploadFile } from "../model";
import { formatCount } from "../utils/format";
import { reportLines } from "../utils/reportLines";
import { UploadField } from "./UploadField";

const DELIMITERS: [value: string, label: string][] = [
  ["", "automatisch"], [";", "puntkomma"], ["\t", "tab"], [",", "komma"], ["|", "streepje"],
];
const ENCODINGS = ["", "utf-8", "cp1252", "iso-8859-15", "utf-16", "cp850"];
const SELECT_CLASSES = "rounded border border-edge-strong bg-surface px-1 py-0.5";

interface UploadSideProps {
  side: "old" | "bc";
  title: string;
  info: UploadInfo | null;
  onInfo: (info: UploadInfo) => void;
}

export function UploadSide({ side, title, info, onInfo }: UploadSideProps) {
  const { data: preview } = usePreview(info?.upload_id ?? null);
  const upload = useUploadFile(side);
  const reparse = useReparse(info?.upload_id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [encoding, setEncoding] = useState("");
  const [delimiter, setDelimiter] = useState("");

  async function run(action: () => Promise<UploadInfo>) {
    setBusy(true);
    setError(null);
    try {
      onInfo(await action());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function pickFile(file: File) {
    setEncoding("");
    setDelimiter("");
    return run(() => upload.mutateAsync(file));
  }

  function changeParse(next: { encoding: string; delimiter: string }) {
    setEncoding(next.encoding);
    setDelimiter(next.delimiter);
    if (info) run(() => reparse.mutateAsync(next));
  }

  const lines = info ? reportLines(info.report) : [];
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">{title}</h2>
      <UploadField title={busy ? "Bezig met inlezen…" : `Bestand voor ${title}`} accept=".csv,.txt,.tsv,.xlsx" onFile={pickFile} />
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      {info && (
        <div className="flex flex-col gap-3 rounded-xl border border-edge bg-surface p-3 text-sm">
          <div>
            <p className="font-medium">{info.filename}</p>
            <p className="text-ink-muted">{formatCount(info.rows)} rijen · {info.columns.length} kolommen</p>
          </div>
          {lines.length > 0 && (
            <ul className="list-disc pl-5 text-xs text-ink-muted">
              {lines.map((line) => <li key={line}>{line}</li>)}
            </ul>
          )}
          {info.delimiter !== null && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-muted">Verkeerd ingelezen?</span>
              <select aria-label="Tekenset" value={encoding} className={SELECT_CLASSES}
                onChange={(e) => changeParse({ encoding: e.target.value, delimiter })}>
                {ENCODINGS.map((v) => <option key={v} value={v}>{v || `tekenset: ${info.encoding}`}</option>)}
              </select>
              {info.delimiter !== "fixed" && (
                <select aria-label="Scheidingsteken" value={delimiter} className={SELECT_CLASSES}
                  onChange={(e) => changeParse({ encoding, delimiter: e.target.value })}>
                  {DELIMITERS.map(([value, label]) => <option key={label} value={value}>{label}</option>)}
                </select>
              )}
            </div>
          )}
          {preview && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>{preview.names.map((name, i) => <th key={i} className="pr-3 pb-1 font-medium whitespace-nowrap">{name}</th>)}</tr>
                </thead>
                <tbody>
                  {preview.rows.map((row, i) => (
                    <tr key={i} className="border-t border-edge">
                      {row.map((cell, j) => <td key={j} className="py-1 pr-3 whitespace-nowrap text-ink-muted">{cell}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
