import classNames from "@app/ui/classnames";
import { formatPercent } from "./format";
import { BUCKET_BAR } from "./labels";
import type { Bucket } from "./queries";

export function ScoreBar({ score, bucket }: { score: number; bucket: Bucket }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-edge" aria-hidden="true">
        {/* the width is a measured value, so it is the one place for an inline style */}
        <div className={classNames("h-full rounded-full", BUCKET_BAR[bucket])} style={{ width: formatPercent(score) }} />
      </div>
      <span className="w-9 text-right text-[12px] text-subtle tabular-nums">{formatPercent(score)}</span>
    </div>
  );
}
