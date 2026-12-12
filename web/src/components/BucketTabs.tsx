import { BUCKETS, BUCKET_LABELS } from "../labels";
import type { Bucket } from "../model";
import classNames from "../utils/classnames";
import { formatCount } from "../utils/format";

interface BucketTabsProps {
  active: Bucket;
  counts: Record<Bucket, number>;
  onSelect: (bucket: Bucket) => void;
}

export function BucketTabs({ active, counts, onSelect }: BucketTabsProps) {
  return (
    <div role="tablist" className="inline-flex gap-1 rounded-lg border border-edge bg-surface p-1">
      {BUCKETS.map((bucket) => (
        <button
          key={bucket}
          type="button"
          role="tab"
          aria-selected={bucket === active}
          onClick={() => onSelect(bucket)}
          className={classNames(
            "rounded-md px-3 py-1.5 text-sm font-medium",
            bucket === active ? "bg-accent text-white" : "text-ink-muted hover:bg-surface-muted",
          )}
        >
          {BUCKET_LABELS[bucket]} <span className="opacity-70 tabular-nums">{formatCount(counts[bucket])}</span>
        </button>
      ))}
    </div>
  );
}
