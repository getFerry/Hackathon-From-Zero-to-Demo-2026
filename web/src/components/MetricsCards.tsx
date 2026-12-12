import type { Metrics } from "../model";
import { formatCount, formatPercent } from "../utils/format";

type MetricRow = { label: string; value: string };

function metricRows(m: Metrics): MetricRow[] {
  return [
    { label: "Precision", value: formatPercent(m.precision) },
    { label: "Recall", value: formatPercent(m.recall) },
    { label: "Foute auto-koppelingen", value: formatCount(m.wrong_auto) },
    { label: "Naar review", value: formatPercent(m.review_share) },
    { label: "Looptijd", value: `${formatCount(m.seconds)} s` },
    { label: "Tokens", value: formatCount(m.tokens) },
  ];
}

export function MetricsCards({ metrics }: { metrics: Metrics }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-6">
      {metricRows(metrics).map((row) => (
        <div key={row.label} className="rounded-xl border border-edge bg-surface p-3">
          <dt className="text-xs text-ink-muted">{row.label}</dt>
          <dd className="text-lg font-semibold tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
