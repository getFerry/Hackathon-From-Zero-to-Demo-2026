import { Button } from "@app/ui/components/button/Button";
import classNames from "@app/ui/classnames";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { CheckCheckIcon } from "lucide-react";
import { formatCount } from "./format";
import { BUCKET_BAR, BUCKET_EMPTY, BUCKET_HINT, BUCKET_LABELS } from "./labels";
import type { Bucket, Decision, Item } from "./queries";
import { ReviewTable } from "./ReviewTable";

interface BucketSectionProps {
  bucket: Bucket;
  /** The total of the bucket; `items` holds fewer when the list is folded or cut off. */
  count: number;
  /** Only the rows that are visible now. */
  items: Item[];
  expanded: boolean;
  selectedKey: string | null;
  busy: boolean;
  onSelect: (key: string) => void;
  onDecide: (item: Item, decision: Decision) => void;
  onUndo: (item: Item) => void;
  onToggle: () => void;
  /** Only for the bucket that may be approved in one click. */
  onApproveAll?: () => void;
  /** How many of the bucket are still without a decision: what "approve all" will confirm. */
  approvable: number;
}

export function BucketSection({
  bucket, count, items, expanded, selectedKey, busy, onSelect, onDecide, onUndo, onToggle, onApproveAll, approvable,
}: BucketSectionProps) {
  const hidden = Math.max(0, count - items.length);
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[13px]">
          <span aria-hidden="true" className={classNames("size-2 rounded-full", BUCKET_BAR[bucket])} />
          <span className="font-semibold text-ink">{BUCKET_LABELS[bucket]}</span>
          <span className="text-subtle">
            {formatCount(count)} artikelen · {BUCKET_HINT[bucket]}
          </span>
        </h2>
        {onApproveAll && (
          <Button iconLeft={<CheckCheckIcon />} disabled={busy || approvable === 0} onClick={onApproveAll}>
            Alle {formatCount(approvable)} goedkeuren
          </Button>
        )}
      </div>
      <div className="overflow-hidden rounded-control border border-line bg-surface">
        {items.length === 0 ? (
          <div className="flex p-6">
            <EmptyFallback size="sm" title={BUCKET_EMPTY[bucket]} />
          </div>
        ) : (
          <ReviewTable bucket={bucket} items={items} selectedKey={selectedKey} busy={busy}
            onSelect={onSelect} onDecide={onDecide} onUndo={onUndo} />
        )}
        {(hidden > 0 || expanded) && (
          <p className="border-t border-line-soft px-3 py-2 text-[12px] text-subtle">
            {hidden > 0 && <>Nog {formatCount(hidden)} artikelen · </>}
            <button type="button" onClick={onToggle} className="cursor-pointer font-medium text-accent-ink hover:underline">
              {expanded ? "Toon minder" : "Toon alles"}
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
