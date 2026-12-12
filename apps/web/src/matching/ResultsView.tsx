import { Alert } from "@app/ui/components/alert/Alert";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { useToast } from "@app/ui/components/toast/Toast";
import { useState } from "react";
import { BucketTabs } from "./BucketTabs";
import { BulkBar } from "./BulkBar";
import { ExportLinks } from "./ExportLinks";
import { errorMessage, formatCount } from "./format";
import { BUCKET_EMPTY } from "./labels";
import { ItemList } from "./ItemList";
import { MetricsRow } from "./MetricsRow";
import {
  bulkConfirm,
  decide as postDecision,
  useMetrics,
  useResults,
  type Bucket,
  type Decision,
  type Item,
} from "./queries";
import { ReviewPanel } from "./ReviewPanel";
import { useHotkeys } from "./useHotkeys";

const EMPTY_ITEMS: Item[] = [];

/** The first bucket that has something to look at: doubt first, since that is where a human is needed. */
const firstOpenBucket = (counts: Record<Bucket, number>): Bucket =>
  (["doubt", "exists", "new"] as const).find((b) => counts[b] > 0) ?? "doubt";

/** The next key without a decision after `fromKey`, or null when nothing is left open. */
function nextUndecidedKey(items: Item[], fromKey: string): string | null {
  const start = items.findIndex((i) => i.old_key === fromKey);
  for (let step = 1; step < items.length; step++) {
    const item = items[(start + step) % items.length];
    if (item.decision === null) return item.old_key;
  }
  return null;
}

interface ResultsViewProps {
  runId: string;
  counts: Record<Bucket, number>;
  /** Changes after every decision, so the lists, counts and figures are fetched again. */
  version: number;
  onChanged: () => void;
  /** Skipped optional steps, shown above the results so nobody assumes they ran. */
  warnings?: string[];
}

export function ResultsView({ runId, counts, version, onChanged, warnings = [] }: ResultsViewProps) {
  const toast = useToast();
  const [bucket, setBucket] = useState<Bucket>(() => firstOpenBucket(counts));
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: metrics } = useMetrics(runId, version);
  const { data: results, isPending } = useResults(runId, bucket, version);

  const items = results?.items ?? EMPTY_ITEMS;
  const selected = items.find((i) => i.old_key === selectedKey) ?? items.at(0) ?? null;

  async function perform(action: () => Promise<unknown>, afterKey?: string | null) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
      if (afterKey) setSelectedKey(afterKey);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function decide(decision: Decision, bcNo?: string) {
    if (!selected || busy) return;
    const next = nextUndecidedKey(items, selected.old_key);
    return perform(() => postDecision(runId, { old_key: selected.old_key, decision, bc_no: bcNo }), next);
  }

  function undo() {
    if (!selected || busy) return;
    return perform(() => postDecision(runId, { old_key: selected.old_key, decision: "undo" }));
  }

  function confirmAbove(minScore: number) {
    return perform(async () => {
      const { affected } = await bulkConfirm(runId, bucket, minScore);
      toast.success(`${formatCount(affected)} artikel(en) bevestigd`);
    });
  }

  function move(delta: number) {
    if (!selected || items.length === 0) return;
    const index = items.findIndex((i) => i.old_key === selected.old_key);
    setSelectedKey(items[Math.min(items.length - 1, Math.max(0, index + delta))].old_key);
  }

  useHotkeys({ j: () => move(1), arrowdown: () => move(1), k: () => move(-1), arrowup: () => move(-1) });

  return (
    <div className="flex flex-col gap-5">
      {warnings.map((warning) => (
        <Alert key={warning} tone="warning">
          {warning}
        </Alert>
      ))}
      {metrics && <MetricsRow metrics={metrics} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BucketTabs
          active={bucket}
          counts={counts}
          onSelect={(next) => {
            setBucket(next);
            setSelectedKey(null);
          }}
        />
        <ExportLinks runId={runId} />
      </div>
      {bucket === "exists" && items.length > 0 && (
        <BulkBar items={items} total={results?.total ?? items.length} busy={busy} onConfirm={confirmAbove} />
      )}
      {error && <Alert tone="danger">{error}</Alert>}
      {isPending ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <ItemList
              items={items}
              selectedKey={selected?.old_key ?? null}
              emptyText={BUCKET_EMPTY[bucket]}
              onSelect={setSelectedKey}
            />
          </div>
          <div className="lg:col-span-3">
            {selected && <ReviewPanel key={selected.old_key} item={selected} busy={busy} onDecide={decide} onUndo={undo} />}
          </div>
        </div>
      )}
      <p className="text-[12px] text-subtle">
        Sneltoetsen: J/K volgende of vorige · Y bevestigen · N afwijzen · X nieuw artikel · Z ongedaan maken · 1 2 3 kandidaat
      </p>
    </div>
  );
}
