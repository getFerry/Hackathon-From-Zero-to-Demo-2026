import { useState } from "react";
import { UploadField } from "../components/UploadField";
import { type UploadInfo, uploadFile } from "../api";

function Side({ side, title }: { side: "old" | "bc"; title: string }) {
  const [info, setInfo] = useState<UploadInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file: File) {
    setBusy(true); setError(null);
    try { setInfo(await uploadFile(side, file)); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">{title}</h2>
      <UploadField title={busy ? "Bezig met inlezen…" : title} accept=".csv,.txt,.tsv,.xlsx" onFile={pick} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {info && (
        <div className="rounded-lg border border-slate-200 p-3 text-sm">
          <p className="font-medium">{info.filename}</p>
          <p className="text-slate-500">{info.rows} rijen · {info.encoding} · {info.delimiter === "\t" ? "tab" : info.delimiter ?? "xlsx"}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {info.columns.map((c) => (
              <li key={c.name} className="flex justify-between gap-3">
                <span>{c.name} <span className="text-slate-400">{c.samples.join(" · ")}</span></span>
                <span className="text-slate-500">{c.suggested_field ?? "—"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function UploadPage() {
  return (
    <div className="mx-auto grid max-w-4xl gap-8 p-8 md:grid-cols-2">
      <Side side="old" title="Oud ERP" />
      <Side side="bc" title="Business Central" />
    </div>
  );
}
