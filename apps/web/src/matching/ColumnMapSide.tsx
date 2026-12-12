import Card from "@app/ui/components/card/Card";
import { Select, type SelectOption } from "@app/ui/components/select/Select";
import { useMemo } from "react";
import { FIELDS, FIELD_LABELS, FIELD_REQUIRED } from "./labels";
import type { ColumnMap, Field, UploadInfo } from "./queries";

/** The select has no empty value, so "do not use this field" gets a value of its own. */
const NO_COLUMN = "∅";

interface ColumnMapSideProps {
  title: string;
  info: UploadInfo;
  map: ColumnMap;
  onChange: (field: Field, column: string | undefined) => void;
}

export function ColumnMapSide({ title, info, map, onChange }: ColumnMapSideProps) {
  const options = useMemo<SelectOption<string>[]>(
    () => [{ value: NO_COLUMN, label: "Niet gebruiken" }, ...info.columns.map((c) => ({ value: c.name, label: c.name }))],
    [info.columns],
  );
  return (
    <Card as="section" padding="sm" className="flex min-w-0 flex-col gap-3 rounded-3xl">
      <h2 className="text-[13px] font-semibold tracking-tight">{title}</h2>
      <ul className="flex flex-col gap-3">
        {FIELDS.map((field) => {
          const column = info.columns.find((c) => c.name === map[field]);
          return (
            <li key={field} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] text-ink">
                  {FIELD_LABELS[field]}
                  {FIELD_REQUIRED[field] && <span className="text-danger"> *</span>}
                </span>
                <Select
                  label={`${title}: kolom voor ${FIELD_LABELS[field].toLowerCase()}`}
                  value={map[field] ?? NO_COLUMN}
                  options={options}
                  placeholder="Niet gebruiken"
                  onChange={(next) => onChange(field, next === NO_COLUMN ? undefined : next)}
                />
              </div>
              {column && <p className="truncate text-[12px] text-subtle">{column.samples.join(" · ")}</p>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
