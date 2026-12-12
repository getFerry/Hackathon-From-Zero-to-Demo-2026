import { CheckCircle2Icon, PlayIcon } from "lucide-react";
import { Alert } from "@app/ui/components/alert/Alert";
import { Button } from "@app/ui/components/button/Button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@app/ui/components/dialog/Dialog";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import classNames from "@app/ui/classnames";
import type { SourceDto } from "../projects/sources";
import { MODE_LABEL, MODE_TEXT, MODES, type MatchMode } from "./labels";

export type MatchPhase =
  | { state: "idle" }
  | { state: "running"; done: number; total: number }
  | { state: "done"; files: number; suggested: number; sure: number; failed: number };

interface MatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: MatchMode;
  onModeChange: (mode: MatchMode) => void;
  /** The old ERP files the automatic mapping goes through. */
  files: SourceDto[];
  /** How many Business Central files the fields come from. */
  targets: number;
  phase: MatchPhase;
  onStart: () => void;
  onReview: () => void;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const filesLine = (files: SourceDto[]) => (files.length === 1 ? files[0]!.filename : `All ${files.length} files`);

/** The automatic mapping: which files, against all Business Central files, then what it found. */
export function MatchDialog({ open, onOpenChange, mode, onModeChange, files, targets, phase, onStart, onReview }: MatchDialogProps) {
  const busy = phase.state === "running";
  const done = phase.state === "done";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <div className="space-y-4 px-6 pt-5.5 pb-5">
          <div className="space-y-1.5">
            <DialogTitle>Start matching</DialogTitle>
            <DialogDescription>
              Every column is compared with the fields of all Business Central files. The suggestions show up in the
              mapping, ready to approve.
            </DialogDescription>
          </div>

          <fieldset disabled={busy || done} className="space-y-2">
            <legend className="mb-1 text-[12px] font-medium text-subtle">Match</legend>
            {MODES.map((value) => (
              <label
                key={value}
                className={classNames(
                  "flex cursor-pointer items-start gap-3 rounded-[10px] border px-3.5 py-3",
                  mode === value ? "border-[1.5px] border-accent bg-accent-wash" : "border-edge",
                  (busy || done) && "cursor-default opacity-70",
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
            <div className="flex items-start justify-between gap-4">
              <dt className="shrink-0 text-subtle">Old ERP</dt>
              <dd className="min-w-0 truncate text-right font-medium text-ink">
                {files.length ? filesLine(files) : "No file"}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="shrink-0 text-subtle">Business Central</dt>
              <dd className="min-w-0 truncate text-right font-medium text-ink">
                {targets ? `All ${count(targets, "file", "files")}` : "No file"}
              </dd>
            </div>
          </dl>

          {phase.state === "running" && (
            <div className="flex flex-col gap-2">
              <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                <Spinner label="Matching" />
                Matching file {Math.min(phase.done + 1, phase.total)} of {phase.total}…
              </p>
              <div
                role="progressbar"
                aria-label="Matching progress"
                aria-valuemin={0}
                aria-valuemax={phase.total}
                aria-valuenow={phase.done}
                className="h-1.5 overflow-hidden rounded-full bg-soft"
              >
                <div
                  className="h-full rounded-full bg-accent transition-[width]"
                  style={{ width: `${(100 * phase.done) / Math.max(phase.total, 1)}%` }}
                />
              </div>
            </div>
          )}
          {phase.state === "done" && (
            <div className="flex flex-col gap-2">
              <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                <CheckCircle2Icon className="size-4 text-success" />
                {count(phase.suggested, "column", "columns")} matched in {count(phase.files, "file", "files")}
              </p>
              <p className="text-[12px] text-muted">
                {phase.sure} sure, {phase.suggested - phase.sure} to check. Approve them in the mapping.
              </p>
              {phase.failed > 0 && <Alert tone="danger">{count(phase.failed, "file", "files")} could not be matched.</Alert>}
            </div>
          )}
        </div>
        <DialogFooter className="justify-end">
          <DialogClose asChild>
            <Button variant="secondary">{done ? "Close" : "Cancel"}</Button>
          </DialogClose>
          {done ? (
            <Button onClick={onReview}>Review suggestions</Button>
          ) : (
            <Button iconLeft={<PlayIcon />} loading={busy} disabled={files.length === 0 || targets === 0} onClick={onStart}>
              Start matching
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
