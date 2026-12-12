import { useState } from "react";
import { Button } from "../components/Button";
import { FIELDS, FIELD_LABELS, REQUIRED_FIELDS } from "../labels";
import { type ColumnMap, type Field, type UploadInfo, startRun } from "../model";

interface MappingPageProps {
  old: UploadInfo;
  bc: UploadInfo;
  onBack: () => void;
  onStarted: (runId: string) => void;
}

/** Per veld de kolom die Ferry voorstelt: de eerste kolom met die herkende naam. */
function initialMap(info: UploadInfo): ColumnMap {
  const map: ColumnMap = {};
  for (const column of info.columns) {
    if (column.suggested_field && !map[column.suggested_field]) map[column.suggested_field] = column.name;
  }
  return map;
}

const isComplete = (map: ColumnMap) => REQUIRED_FIELDS.every((field) => Boolean(map[field]));

interface MapSideProps {
  title: string;
  info: UploadInfo;
  map: ColumnMap;
  onChange: (field: Field, column: string) => void;
}

function MapSide({ title, info, map, onChange }: MapSideProps) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-edge bg-surface p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="flex flex-col gap-3">
        {FIELDS.map((field) => {
          const column = info.columns.find((c) => c.name === map[field]);
          return (
            <li key={field} className="flex flex-col gap-1">
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>{FIELD_LABELS[field]}{REQUIRED_FIELDS.includes(field) && <span className="text-bad"> *</span>}</span>
                <select value={map[field] ?? ""} onChange={(e) => onChange(field, e.target.value)}
                  className="w-48 rounded border border-edge-strong bg-surface px-2 py-1 text-sm">
                  <option value="">niet gebruiken</option>
                  {info.columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </label>
              {column && <p className="truncate text-xs text-ink-muted">{column.samples.join(" · ")}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MappingPage({ old, bc, onBack, onStarted }: MappingPageProps) {
  const [oldMap, setOldMap] = useState(() => initialMap(old));
  const [bcMap, setBcMap] = useState(() => initialMap(bc));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = isComplete(oldMap) && isComplete(bcMap);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const { run_id } = await startRun({
        old_upload_id: old.upload_id, bc_upload_id: bc.upload_id, column_map: { old: oldMap, bc: bcMap },
      });
      onStarted(run_id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-ink-muted">
        Controleer welke kolom bij welk veld hoort. Artikelnummer en omschrijving zijn verplicht; een EAN verbetert de score.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <MapSide title="Oud ERP" info={old} map={oldMap} onChange={(f, c) => setOldMap((m) => ({ ...m, [f]: c || undefined }))} />
        <MapSide title="Business Central" info={bc} map={bcMap} onChange={(f, c) => setBcMap((m) => ({ ...m, [f]: c || undefined }))} />
      </div>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <div className="flex justify-between">
        <Button onClick={onBack} disabled={busy}>Terug</Button>
        <Button variant="primary" onClick={start} disabled={!ready || busy}>
          {busy ? "Starten…" : "Start matching"}
        </Button>
      </div>
    </div>
  );
}
