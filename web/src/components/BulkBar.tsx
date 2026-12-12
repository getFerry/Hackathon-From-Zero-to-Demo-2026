import { useMemo, useState } from "react";
import type { Item } from "../model";
import { formatCount, formatPercent } from "../utils/format";
import { Button } from "./Button";

interface BulkBarProps {
  items: Item[];
  busy: boolean;
  onConfirm: (minScore: number) => void;
}

export function BulkBar({ items, busy, onConfirm }: BulkBarProps) {
  const [minScore, setMinScore] = useState(0.95);
  const affected = useMemo(
    () => items.filter((i) => i.candidates.length > 0 && i.decision === null && i.score >= minScore).length,
    [items, minScore],
  );
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-edge bg-surface p-3">
      <label className="flex items-center gap-3 text-sm">
        <span className="text-ink-muted">Zekerheid vanaf</span>
        <input
          type="range" min={0.5} max={1} step={0.01} value={minScore}
          onChange={(e) => setMinScore(Number(e.target.value))}
          className="accent-accent"
        />
        <span className="w-10 tabular-nums">{formatPercent(minScore)}</span>
      </label>
      <Button variant="primary" disabled={busy || affected === 0} onClick={() => onConfirm(minScore)}>
        Bevestig {formatCount(affected)} artikel(en)
      </Button>
    </div>
  );
}
