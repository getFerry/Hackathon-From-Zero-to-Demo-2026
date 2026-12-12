import { useState } from "react";
import { Button } from "../components/Button";
import { UploadSide } from "../components/UploadSide";
import type { UploadInfo } from "../model";

interface UploadPageProps {
  onContinue: (old: UploadInfo, bc: UploadInfo) => void;
}

export function UploadPage({ onContinue }: UploadPageProps) {
  const [old, setOld] = useState<UploadInfo | null>(null);
  const [bc, setBc] = useState<UploadInfo | null>(null);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-8 md:grid-cols-2">
        <UploadSide side="old" title="Oud ERP" info={old} onInfo={setOld} />
        <UploadSide side="bc" title="Business Central" info={bc} onInfo={setBc} />
      </div>
      <div className="flex justify-end">
        <Button variant="primary" disabled={!old || !bc} onClick={() => old && bc && onContinue(old, bc)}>
          Verder naar kolommen
        </Button>
      </div>
    </div>
  );
}
