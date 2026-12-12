import classNames from "@app/ui/classnames";
import { formatCount, formatPercent } from "./format";
import type { Metrics } from "./queries";

type Metric = { label: string; value: string; alarming?: boolean };

/** Only what is known: without an answer key there is no precision, recall or count of wrong links. */
function metricsOf(m: Metrics): Metric[] {
  const rows: (Metric | null)[] = [
    m.precision === null ? null : { label: "Precision", value: formatPercent(m.precision) },
    m.recall === null ? null : { label: "Recall", value: formatPercent(m.recall) },
    m.wrong_auto === null ? null : { label: "Foute auto-koppelingen", value: formatCount(m.wrong_auto), alarming: m.wrong_auto > 0 },
    { label: "Naar review", value: formatPercent(m.review_share) },
    { label: "Looptijd", value: `${formatCount(m.seconds)} s` },
  ];
  return rows.filter((row) => row !== null);
}

export function MetricsRow({ metrics }: { metrics: Metrics }) {
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {metricsOf(metrics).map((metric) => (
        <div key={metric.label} className="rounded-control border border-line bg-backdrop px-3 py-2.5">
          <dt className="text-[12px] text-subtle">{metric.label}</dt>
          <dd className={classNames("text-[15px] font-semibold tabular-nums", metric.alarming ? "text-danger" : "text-ink")}>
            {metric.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
