import { SourceUploader } from "./SourceUploader";
import { UploadedFiles } from "./UploadedFiles";
import { SIDE_HINT, SIDE_LABEL, type SourceDto, type SourceSide } from "./sources";

/** Onboarding step for one system: this system's uploaded files on the left, the upload tray for this system on the right. */
export function UploadStep({
  projectId,
  side,
  sources,
  onChange,
}: {
  projectId: string;
  side: SourceSide;
  sources: SourceDto[];
  onChange: () => void;
}) {
  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4 md:flex-row">
      <aside
        aria-label={`Uploaded ${SIDE_LABEL[side]} files`}
        className="flex max-h-64 w-full shrink-0 flex-col gap-3 border-b border-line pb-4 md:max-h-none md:w-72 md:border-r md:border-b-0 md:pr-4 md:pb-0"
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          <UploadedFiles sources={sources.filter((s) => s.side === side)} onRemoved={onChange} />
        </div>
      </aside>
      <div className="flex min-h-72 min-w-0 flex-1 flex-col gap-3">
        <p className="text-[12px] text-subtle">
          {SIDE_LABEL[side]}: {SIDE_HINT[side]}
        </p>
        <SourceUploader projectId={projectId} side={side} onUploaded={onChange} />
      </div>
    </div>
  );
}
