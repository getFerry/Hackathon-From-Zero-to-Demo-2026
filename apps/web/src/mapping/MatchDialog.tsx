import { PlayIcon } from "lucide-react";
import { Button } from "@app/ui/components/button/Button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@app/ui/components/dialog/Dialog";
import classNames from "@app/ui/classnames";
import { SIDE_LABEL, SIDES, type SourceDto, type SourceSide } from "../projects/sources";
import { MODE_LABEL, MODE_TEXT, MODES } from "./labels";
import { MatchRunPanel } from "./MatchRunPanel";
import type { MatchMode } from "./plan";

interface MatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: MatchMode;
  onModeChange: (mode: MatchMode) => void;
  plan: Record<SourceSide, SourceDto[]>;
  skipped: number;
  runnable: boolean;
  starting: boolean;
  runId: string | null;
  onStart: () => void;
  onViewResults: () => void;
}

const filesLine = (files: SourceDto[]) =>
  files.length === 0
    ? "No usable file"
    : files.length === 1
      ? files[0]!.filename
      : `All ${files.length} files`;

export function MatchDialog({
  open,
  onOpenChange,
  mode,
  onModeChange,
  plan,
  skipped,
  runnable,
  starting,
  runId,
  onStart,
  onViewResults,
}: MatchDialogProps) {
  const started = runId !== null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <div className="space-y-4 px-6 pt-5.5 pb-5">
          <div className="space-y-1.5">
            <DialogTitle>{started ? "Matching" : "Start matching"}</DialogTitle>
            <DialogDescription>
              {started
                ? "You can close this window, the matching keeps running."
                : "Every field that is not approved yet uses the automatic suggestion."}
            </DialogDescription>
          </div>

          <fieldset disabled={started || starting} className="space-y-2">
            <legend className="mb-1 text-[12px] font-medium text-subtle">Match with</legend>
            {MODES.map((value) => (
              <label
                key={value}
                className={classNames(
                  "flex cursor-pointer items-start gap-3 rounded-[10px] border px-3.5 py-3",
                  mode === value ? "border-[1.5px] border-accent bg-accent-wash" : "border-edge",
                  (started || starting) && "cursor-default opacity-70",
                )}
              >
                <input
                  type="radio"
                  name="match-mode"
                  value={value}
                  checked={mode === value}
                  onChange={() => onModeChange(value)}
                  className="mt-0.5 accent-accent"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-ink">{MODE_LABEL[value]}</span>
                  <span className="text-[12px] text-muted">{MODE_TEXT[value]}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <dl className="space-y-1.5 rounded-card bg-backdrop px-4 py-3 text-[12px]">
            {SIDES.map((side) => (
              <div key={side} className="flex items-start justify-between gap-4">
                <dt className="shrink-0 text-subtle">{SIDE_LABEL[side]}</dt>
                <dd className="min-w-0 truncate text-right font-medium text-ink" title={plan[side].map((f) => f.filename).join(", ")}>
                  {filesLine(plan[side])}
                </dd>
              </div>
            ))}
            {skipped > 0 && (
              <p className="pt-1 text-subtle">
                {skipped} {skipped === 1 ? "file has" : "files have"} no item number or description column and are left out.
              </p>
            )}
          </dl>

          {started && <MatchRunPanel runId={runId} />}
        </div>
        <DialogFooter className="justify-end">
          <DialogClose asChild>
            <Button variant="secondary">{started ? "Close" : "Cancel"}</Button>
          </DialogClose>
          {started ? (
            <Button onClick={onViewResults}>View results</Button>
          ) : (
            <Button iconLeft={<PlayIcon />} loading={starting} disabled={!runnable} onClick={onStart}>
              Start matching
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
