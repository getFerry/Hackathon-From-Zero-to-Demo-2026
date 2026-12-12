import { Button } from "@app/ui/components/button/Button";
import { CheckCheckIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { formatCount, formatPercent } from "./format";
import type { Item } from "./queries";

interface BulkBarProps {
  items: Item[];
  /** How many the bucket holds in total; more than `items` when the list is cut off. */
  total: number;
  busy: boolean;
  onConfirm: (minScore: number) => void;
}

/** "Confirm everything above X", with the effect shown before it is carried out. */
export function BulkBar({ items, total, busy, onConfirm }: BulkBarProps) {
  const [minScore, setMinScore] = useState(0.95);
  const affected = useMemo(
    () => items.filter((i) => i.candidates.length > 0 && i.decision === null && i.score >= minScore).length,
    [items, minScore],
  );
  const complete = items.length >= total;
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-control border border-line bg-backdrop px-4 py-3">
      <label className="flex items-center gap-3 text-[13px]">
        <span className="text-muted">Zekerheid vanaf</span>
        <input
          type="range"
          min={0.5}
          max={1}
          step={0.01}
          value={minScore}
          onChange={(e) => setMinScore(Number(e.target.value))}
          className="accent-accent"
        />
        <span className="w-10 text-ink tabular-nums">{formatPercent(minScore)}</span>
      </label>
      <Button iconLeft={<CheckCheckIcon />} disabled={busy || affected === 0} onClick={() => onConfirm(minScore)}>
        Bevestig {complete ? "" : "minstens "}
        {formatCount(affected)} artikel(en)
      </Button>
      {!complete && (
        <span className="text-[12px] text-subtle">
          Voorbeeld uit de eerste {formatCount(items.length)} van {formatCount(total)}.
        </span>
      )}
    </div>
  );
}
