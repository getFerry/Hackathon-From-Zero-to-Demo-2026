import ColumnName from "@app/ui/components/column-name/ColumnName";
import { Select } from "@app/ui/components/select/Select";
import classNames from "@app/ui/classnames";
import type { Field, UploadColumn } from "../matching/queries";
import { FIELD_NAME, MAP_FIELDS } from "./labels";

const ROW_COLUMNS = "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_8rem] lg:gap-x-8";
const CELL = "flex min-w-0 items-center py-1.5 lg:py-4";
const FIELD_OPTIONS = MAP_FIELDS.map((value) => ({ value, label: FIELD_NAME[value] }));

interface ColumnRowProps {
  column: UploadColumn;
  onChoose: (field: Field) => void;
  isLast: boolean;
}

/** A column of the file that fills no field: give it one, or leave it out. */
export function ColumnRow({ column, onChoose, isLast }: ColumnRowProps) {
  return (
    <li className={classNames(`grid px-5 ${ROW_COLUMNS}`, !isLast && "border-b border-line")}>
      <div className={CELL}>
        <ColumnName name={column.name} samples={column.samples.slice(0, 5)} />
      </div>
      <div className={`${CELL} flex-col items-stretch gap-1.5`}>
        <div className="w-full min-w-0 [&>button]:w-full">
          <Select
            size="lg"
            label={`Field for ${column.name}`}
            placeholder="No field"
            value=""
            options={FIELD_OPTIONS}
            onChange={onChoose}
          />
        </div>
        <p className="flex min-w-0 items-center gap-2 text-[12px] text-subtle">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-warn" />
          <span className="truncate">Not used for any field</span>
        </p>
      </div>
      <div className={`${CELL} lg:justify-start`} />
    </li>
  );
}
