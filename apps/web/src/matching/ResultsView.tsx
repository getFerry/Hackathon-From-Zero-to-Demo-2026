import { Alert } from "@app/ui/components/alert/Alert";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { useToast } from "@app/ui/components/toast/Toast";
import { useState } from "react";
import { BucketSection } from "./BucketSection";
import { ExportLinks } from "./ExportLinks";
import { errorMessage, formatCount } from "./format";
import { BUCKETS } from "./labels";
import {
  bulkConfirm,
  decide as postDecision,
  useResults,
  type Bucket,
  type Decision,
  type Item,
} from "./queries";
import { ReviewLegend } from "./ReviewLegend";
import { useHotkeys } from "./useHotkeys";

const PREVIEW_ROWS = 5;
const EMPTY_ITEMS: Item[] = [];

interface ResultsViewProps {
  runId: string;
  counts: Record<Bucket, number>;
  /** Changes after every decision, so the lists and counts are fetched again. */
  version: number;
  onChanged: () => void;
  /** Skipped optional steps, shown above the results so nobody assumes they ran. */
  warnings?: string[];
}

export function ResultsView({ runId, counts, version, onChanged, warnings = [] }: ResultsViewProps) {
  const toast = useToast();
  const exists = useResults(runId, "exists", version);
  const doubt = useResults(runId, "doubt", version);
  const fresh = useResults(runId, "new", version);
  const [expanded, setExpanded] = useState<Record<Bucket, boolean>>({ exists: false, doubt: false, new: false });
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loaded: Record<Bucket, Item[]> = {
    exists: exists.data?.items ?? EMPTY_ITEMS,
    doubt: doubt.data?.items ?? EMPTY_ITEMS,
    new: fresh.data?.items ?? EMPTY_ITEMS,
  };
  const visible: Record<Bucket, Item[]> = {
    exists: expanded.exists ? loaded.exists : loaded.exists.slice(0, PREVIEW_ROWS),
    doubt: expanded.doubt ? loaded.doubt : loaded.doubt.slice(0, PREVIEW_ROWS),
    new: expanded.new ? loaded.new : loaded.new.slice(0, PREVIEW_ROWS),
  };
  const rows = BUCKETS.flatMap((bucket) => visible[bucket]);
  const selected = rows.find((i) => i.old_key === selectedKey) ?? null;
  const total = counts.exists + counts.doubt + counts.new;

  async function perform(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function decide(item: Item, decision: Decision) {
    if (busy) return;
    const bcNo = decision === "confirm" ? item.candidates.at(0)?.bc_no : undefined;
    return perform(() => postDecision(runId, { old_key: item.old_key, decision, bc_no: bcNo }));
  }

  function undo(item: Item) {
    if (busy) return;
    return perform(() => postDecision(runId, { old_key: item.old_key, decision: "undo" }));
  }

  function approveAll() {
    return perform(async () => {
      const { affected } = await bulkConfirm(runId, "exists", 0);
      toast.success(`${formatCount(affected)} artikel(en) bevestigd`);
    });
  }

  function move(delta: number) {
    if (rows.length === 0) return;
    const index = selected ? rows.indexOf(selected) : delta > 0 ? -1 : rows.length;
    setSelectedKey(rows[Math.min(rows.length - 1, Math.max(0, index + delta))].old_key);
  }

  function decideSelected(decision: Decision) {
    if (selected?.bucket === "doubt" && selected.decision === null && (decision !== "confirm" || selected.candidates.length > 0)) {
      decide(selected, decision);
    }
  }

  useHotkeys({
    j: () => move(1),
    arrowdown: () => move(1),
    k: () => move(-1),
    arrowup: () => move(-1),
    y: () => decideSelected("confirm"),
    n: () => decideSelected("reject"),
    x: () => decideSelected("new"),
    z: () => selected?.bucket === "doubt" && selected.decision && undo(selected),
  });

  const loading = exists.isPending || doubt.isPending || fresh.isPending;

  return (
    <div className="flex flex-col gap-5">
      {warnings.map((warning) => (
        <Alert key={warning} tone="warning">
          {warning}
        </Alert>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[18px] font-semibold text-ink">Resultaten</h2>
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-[13px] text-subtle">
            {formatCount(total)} artikelen · {formatCount(counts.doubt)} beslissingen over
          </span>
          <ExportLinks runId={runId} />
        </div>
      </div>
      <ReviewLegend />
      {error && <Alert tone="danger">{error}</Alert>}
      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : (
        BUCKETS.map((bucket) => (
          <BucketSection
            key={bucket}
            bucket={bucket}
            count={counts[bucket]}
            items={visible[bucket]}
            expanded={expanded[bucket]}
            selectedKey={selectedKey}
            busy={busy}
            onSelect={setSelectedKey}
            onDecide={decide}
            onUndo={undo}
            onToggle={() => setExpanded((prev) => ({ ...prev, [bucket]: !prev[bucket] }))}
            onApproveAll={bucket === "exists" ? approveAll : undefined}
            approvable={counts.exists - loaded.exists.filter((i) => i.decision !== null).length}
          />
        ))
      )}
      <p className="text-[12px] text-subtle">
        Elke keuze wordt meteen opgeslagen. Er wordt zelf niets in Business Central geschreven. Sneltoetsen: J/K rij kiezen ·
        Y juiste match · N foute match · X nieuw artikel · Z ongedaan maken
      </p>
    </div>
  );
}
