import { Button } from "@app/ui/components/button/Button";
import { ArrowRightIcon } from "lucide-react";
import type { UploadInfo } from "./queries";
import { UploadSide } from "./UploadSide";

interface UploadStepProps {
  old: UploadInfo | null;
  bc: UploadInfo | null;
  onOld: (info: UploadInfo) => void;
  onBc: (info: UploadInfo) => void;
  onContinue: () => void;
}

export function UploadStep({ old, bc, onOld, onBc, onContinue }: UploadStepProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-6 md:grid-cols-2">
        <UploadSide side="old" title="Oud ERP" info={old} onInfo={onOld} />
        <UploadSide side="bc" title="Business Central" info={bc} onInfo={onBc} />
      </div>
      <div className="flex justify-end">
        <Button disabled={!old || !bc} iconRight={<ArrowRightIcon />} onClick={onContinue}>
          Verder naar kolommen
        </Button>
      </div>
    </div>
  );
}
