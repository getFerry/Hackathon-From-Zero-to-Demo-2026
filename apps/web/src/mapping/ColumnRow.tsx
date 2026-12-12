import { CheckIcon, XIcon } from "lucide-react";
import { Button } from "@app/ui/components/button/Button";
import ColumnName from "@app/ui/components/column-name/ColumnName";
import ColumnPicker, { type ColumnOption } from "@app/ui/components/column-picker/ColumnPicker";
import Tooltip from "@app/ui/components/tooltip/Tooltip";
import classNames from "@app/ui/classnames";
import { FieldStatus } from "./FieldStatus";
import { NO_FIELD, type ColumnRowData } from "./rows";

const ROW_COLUMNS = "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_8rem] lg:gap-x-8";
const CELL = "flex min-w-0 items-center py-1.5 lg:py-4";

interface ColumnRowProps {
  row: ColumnRowData;
  options: readonly ColumnOption[];
  /** Values of the chosen field in Business Central. */
  samples: readonly string[];
  onChoose: (choice: string) => void;
  onApprove: () => void;
  onClear: () => void;
  isLast: boolean;
}

/** One column of the old file: the Business Central field it fills, and what a person still has to do. */
export function ColumnRow({ row, options: fieldOptions, samples, onChoose, onApprove, onClear, isLast }: ColumnRowProps) {
  const options = [...fieldOptions, { value: NO_FIELD, label: "Fills no field", samples: "", elsewhere: "" }];
  const decided = row.state === "confirmed" || row.state === "absent";
  return (
    <li className={classNames(`group/row grid px-5 ${ROW_COLUMNS}`, !isLast && "border-b border-line")}>
      <div className={CELL}>
        <ColumnName name={row.name} samples={row.samples.slice(0, 5)} />
      </div>

      <div className={`${CELL} flex-col items-stretch gap-1.5`}>
        <div className="flex min-w-0 items-center gap-2">
          <div className="min-w-0 flex-1">
            <ColumnPicker
              label={`Field for ${row.name}`}
              placeholder="Choose a field"
              value={row.state === "absent" ? NO_FIELD : (row.field ?? "")}
              absent={NO_FIELD}
              options={options}
              onChoose={onChoose}
            />
          </div>
          {decided && (
            <Tooltip content="Undo my choice">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Undo my choice for ${row.name}`}
                onClick={onClear}
                className="shrink-0 text-subtle opacity-0 transition-opacity focus-visible:opacity-100 group-hover/row:opacity-100"
              >
                <XIcon />
              </Button>
            </Tooltip>
          )}
        </div>
        <FieldStatus row={row} samples={samples} />
      </div>

      <div className={`${CELL} flex-col items-stretch justify-center gap-2 lg:items-start`}>
        {row.state === "todo" ? (
          <Button variant="secondary" iconLeft={<CheckIcon />} onClick={onApprove}>
            Approve
          </Button>
        ) : decided ? (
          <span className="flex h-8 items-center gap-1.5 text-[13px] text-subtle">
            <CheckIcon className="size-4" />
            Approved
          </span>
        ) : null}
      </div>
    </li>
  );
}
