import { CheckIcon, CircleDashedIcon, FileSpreadsheetIcon, FileTextIcon, Trash2Icon } from "lucide-react";
import { Link } from "react-router";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import { CheckBox } from "@app/ui/components/checkbox/CheckBox";
import { ConfirmRemove } from "@app/ui/components/confirm-remove/ConfirmRemove";
import classNames from "@app/ui/classnames";
import { deleteSource, formatBytes, type SourceDto } from "./sources";

interface SourceRowProps {
  source: SourceDto;
  selected: boolean;
  onToggle: () => void;
  onRemoved: () => void;
}

export function SourceRow({ source, selected, onToggle, onRemoved }: SourceRowProps) {
  const Icon = source.filename.toLowerCase().endsWith(".xlsx") ? FileSpreadsheetIcon : FileTextIcon;
  return (
    <div
      className={classNames(
        "group relative flex h-10 w-full items-center gap-3 rounded-xl pr-3 transition-[colors] duration-300 hover:bg-accent-soft",
        selected && "bg-accent-soft",
      )}
    >
      <div className="relative z-10 flex h-full w-12 cursor-pointer items-center justify-center" onClick={onToggle}>
        <CheckBox
          size="sm"
          className={classNames(!selected && "hidden group-hover:flex")}
          checked={selected}
          onClick={(e) => e.stopPropagation()}
          onCheckedChange={onToggle}
          aria-label={source.filename}
        />
      </div>
      <h3 className="flex min-w-0 flex-1 flex-row items-center gap-3">
        <Icon className="size-4 shrink-0 text-subtle" />
        <Link
          to={source.id}
          draggable={false}
          className="truncate text-[13px] font-medium text-ink after:absolute after:inset-0"
        >
          {source.filename}
        </Link>
      </h3>
      <span className="w-28 shrink-0 text-right text-[12px] text-subtle tabular-nums">
        {source.rows.toLocaleString("en")} rows
      </span>
      <span className="w-20 shrink-0 text-right text-[12px] text-subtle tabular-nums">
        {formatBytes(source.size_bytes)}
      </span>
      <span className="flex w-6 shrink-0 justify-center">
        {source.to_check > 0 ? (
          <span title={`${source.to_check} rows to check`}>
            <CircleDashedIcon className="size-4 text-warn" />
          </span>
        ) : (
          <span title="Ready">
            <CheckIcon className="size-4 text-success" />
          </span>
        )}
      </span>
      <div className="relative opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <ConfirmRemove
          title={`Remove ${source.filename}?`}
          description="The file is removed from this project. Your original stays untouched."
          remove={() => deleteSource(source.id)}
          onRemoved={onRemoved}
          trigger={
            <BaseButton
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${source.filename}`}
              className="text-faint hover:text-body"
            >
              <Trash2Icon className="size-4" />
            </BaseButton>
          }
        />
      </div>
    </div>
  );
}
