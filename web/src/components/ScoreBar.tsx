import type { Bucket } from "../model";
import classNames from "../utils/classnames";
import { formatPercent } from "../utils/format";

const FILL_CLASSES: Record<Bucket, string> = { exists: "bg-good", doubt: "bg-warn", new: "bg-ink-faint" };

interface ScoreBarProps {
  score: number;
  bucket: Bucket;
}

export function ScoreBar({ score, bucket }: ScoreBarProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-edge">
        <div className={classNames("h-full rounded-full", FILL_CLASSES[bucket])} style={{ width: formatPercent(score) }} />
      </div>
      <span className="w-10 text-right text-xs text-ink-muted tabular-nums">{formatPercent(score)}</span>
    </div>
  );
}
