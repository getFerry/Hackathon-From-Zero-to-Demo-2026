import { useState } from "react";
import { BucketTabs } from "../components/BucketTabs";
import { BulkBar } from "../components/BulkBar";
import { ExportLinks } from "../components/ExportLinks";
import { ItemList } from "../components/ItemList";
import { MetricsCards } from "../components/MetricsCards";
import { ReviewPanel } from "../components/ReviewPanel";
import { RunProgress } from "../components/RunProgress";
import { useHotkeys } from "../hooks/useHotkeys";
import {
  type Bucket, type Decision, type Item, useBulkConfirm, useDecide, useMetrics, useResults, useRunStatus,
} from "../model";

const EMPTY_ITEMS: Item[] = [];
const NO_COUNTS: Record<Bucket, number> = { exists: 0, doubt: 0, new: 0 };

/** De volgende sleutel zonder beslissing na `fromKey`, of null als er niets meer open staat. */
function nextUndecidedKey(items: Item[], fromKey: string): string | null {
  const start = items.findIndex((i) => i.old_key === fromKey);
  for (let step = 1; step < items.length; step++) {
    const item = items[(start + step) % items.length];
    if (item.decision === null) return item.old_key;
  }
  return null;
}

export function ResultsPage({ runId }: { runId: string }) {
  const { data: status } = useRunStatus(runId);
  const { data: metrics } = useMetrics(runId);
  const [bucket, setBucket] = useState<Bucket>("doubt");
  const { data: results } = useResults(runId, bucket);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const decideMutation = useDecide(runId);
  const bulk = useBulkConfirm(runId);
  const busy = decideMutation.isPending || bulk.isPending;
  const [error, setError] = useState<string | null>(null);

  const items = results?.items ?? EMPTY_ITEMS;
  const selected = items.find((i) => i.old_key === selectedKey) ?? items.at(0) ?? null;

  async function perform(action: () => Promise<unknown>, afterKey?: string | null) {
    setError(null);
    try {
      await action();
      if (afterKey) setSelectedKey(afterKey);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function decide(decision: Decision, bcNo?: string) {
    if (!selected || busy) return;
    const next = nextUndecidedKey(items, selected.old_key);
    return perform(() => decideMutation.mutateAsync({ old_key: selected.old_key, decision, bc_no: bcNo }), next);
  }

  function undo() {
    if (!selected || busy) return;
    return perform(() => decideMutation.mutateAsync({ old_key: selected.old_key, decision: "undo" }));
  }

  function move(delta: number) {
    if (!selected || items.length === 0) return;
    const index = items.findIndex((i) => i.old_key === selected.old_key);
    const target = Math.min(items.length - 1, Math.max(0, index + delta));
    setSelectedKey(items[target].old_key);
  }

  useHotkeys({ j: () => move(1), arrowdown: () => move(1), k: () => move(-1), arrowup: () => move(-1) });

  if (!status) return <p className="text-sm text-ink-muted">Laden…</p>;
  if (status.status !== "done") return <RunProgress status={status} />;

  return (
    <div className="flex flex-col gap-5">
      {metrics && <MetricsCards metrics={metrics} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BucketTabs active={bucket} counts={status.counts ?? NO_COUNTS}
          onSelect={(next) => { setBucket(next); setSelectedKey(null); }} />
        <ExportLinks runId={runId} />
      </div>
      {bucket === "exists" && (
        <BulkBar items={items} busy={busy}
          onConfirm={(minScore) => perform(() => bulk.mutateAsync({ bucket, minScore }))} />
      )}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <ItemList items={items} selectedKey={selected?.old_key ?? null} onSelect={setSelectedKey} />
        </div>
        <div className="lg:col-span-3">
          {selected && <ReviewPanel key={selected.old_key} item={selected} busy={busy} onDecide={decide} onUndo={undo} />}
        </div>
      </div>
      <p className="text-xs text-ink-muted">Sneltoetsen: J/K volgende of vorige · Y bevestigen · N afwijzen · X nieuw artikel · Z ongedaan maken · 1 2 3 kandidaat</p>
    </div>
  );
}
