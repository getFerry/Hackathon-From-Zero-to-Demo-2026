import classNames from "@app/ui/classnames";
import Card from "@app/ui/components/card/Card";

export type FieldRow = { label: string; value: string | null; differs?: boolean };

/** One article as label/value rows; a row that differs from the other side is marked. */
export function ArticleCard({ title, rows }: { title: string; rows: FieldRow[] }) {
  return (
    <Card as="section" padding="sm" className="flex min-w-0 flex-col gap-2 rounded-3xl">
      <h3 className="text-[12px] font-medium text-subtle">{title}</h3>
      <dl className="flex flex-col gap-1">
        {rows.map((row) => (
          <div key={row.label} className={classNames("rounded-lg px-2 py-1", row.differs && "bg-warn-soft")}>
            <dt className={classNames("text-[12px]", row.differs ? "text-warn-ink" : "text-subtle")}>{row.label}</dt>
            <dd className="text-[13px] break-words text-ink">{row.value ?? "—"}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
