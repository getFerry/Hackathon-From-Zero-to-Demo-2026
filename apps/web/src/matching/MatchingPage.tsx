import { useState } from "react";
import { useParams } from "react-router";
import { MappingStep } from "./MappingStep";
import { MatchingShell } from "./MatchingShell";
import type { UploadInfo } from "./queries";
import { UploadStep } from "./UploadStep";

/** Upload both exports, check the column mapping, start the run. The result is on RunPage. */
export function MatchingPage() {
  const { id = "" } = useParams();
  const [mapping, setMapping] = useState(false);
  const [old, setOld] = useState<UploadInfo | null>(null);
  const [bc, setBc] = useState<UploadInfo | null>(null);
  return (
    <MatchingShell projectId={id} step={mapping ? "mapping" : "upload"}>
      {mapping && old && bc ? (
        <MappingStep projectId={id} old={old} bc={bc} onBack={() => setMapping(false)} />
      ) : (
        <UploadStep old={old} bc={bc} onOld={setOld} onBc={setBc} onContinue={() => setMapping(true)} />
      )}
    </MatchingShell>
  );
}
