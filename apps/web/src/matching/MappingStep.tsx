import { Alert } from "@app/ui/components/alert/Alert";
import { Button } from "@app/ui/components/button/Button";
import { ArrowLeftIcon, PlayIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { useNavigate } from "react-router";
import { ColumnMapSide } from "./ColumnMapSide";
import { errorMessage } from "./format";
import { FIELD_REQUIRED } from "./labels";
import { startRun, type ColumnMap, type Field, type UploadInfo } from "./queries";

/** Per field the column the API suggests: the first column with that recognised name. */
function initialMap(info: UploadInfo): ColumnMap {
  const map: ColumnMap = {};
  for (const column of info.columns) {
    if (column.suggested_field && !map[column.suggested_field]) map[column.suggested_field] = column.name;
  }
  return map;
}

const isComplete = (map: ColumnMap) => (Object.keys(FIELD_REQUIRED) as Field[]).every((f) => !FIELD_REQUIRED[f] || map[f]);

interface MappingStepProps {
  projectId: string;
  old: UploadInfo;
  bc: UploadInfo;
  onBack: () => void;
}

export function MappingStep({ projectId, old, bc, onBack }: MappingStepProps) {
  const navigate = useNavigate();
  const [oldMap, setOldMap] = useState(() => initialMap(old));
  const [bcMap, setBcMap] = useState(() => initialMap(bc));
  const [error, setError] = useState<string | null>(null);
  const [starting, startTransition] = useTransition();
  const ready = isComplete(oldMap) && isComplete(bcMap);

  const change = (set: typeof setOldMap) => (field: Field, column: string | undefined) =>
    set((map) => ({ ...map, [field]: column }));

  function start() {
    startTransition(async () => {
      setError(null);
      try {
        const { run_id } = await startRun({
          old_upload_id: old.upload_id,
          bc_upload_id: bc.upload_id,
          project_id: projectId,
          column_map: { old: oldMap, bc: bcMap },
        });
        navigate(`/projects/${projectId}/matching/${run_id}`);
      } catch (e) {
        setError(errorMessage(e));
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[12px] text-muted">
        Controleer welke kolom bij welk veld hoort. Artikelnummer en omschrijving zijn verplicht; een EAN maakt de score
        betrouwbaarder.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <ColumnMapSide title="Oud ERP" info={old} map={oldMap} onChange={change(setOldMap)} />
        <ColumnMapSide title="Business Central" info={bc} map={bcMap} onChange={change(setBcMap)} />
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex justify-between">
        <Button variant="secondary" iconLeft={<ArrowLeftIcon />} disabled={starting} onClick={onBack}>
          Terug
        </Button>
        <Button iconLeft={<PlayIcon />} loading={starting} disabled={!ready} onClick={start}>
          Start matching
        </Button>
      </div>
    </div>
  );
}
