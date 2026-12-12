import { InfoIcon } from "lucide-react";
import Tooltip from "@app/ui/components/tooltip/Tooltip";
import type { Field } from "../matching/queries";
import { FIELD_HINT, FIELD_NAME, FIELD_REQUIRED } from "./labels";

export function FieldName({ field }: { field: Field }) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="truncate text-[13px] font-medium text-ink">{FIELD_NAME[field]}</span>
      {FIELD_REQUIRED[field] && (
        <Tooltip content="Required">
          <span className="shrink-0 cursor-default text-[13px] leading-none font-medium text-warn-ink">
            *<span className="sr-only">Required</span>
          </span>
        </Tooltip>
      )}
      <Tooltip content={FIELD_HINT[field]} side="left">
        <span tabIndex={0} className="shrink-0 cursor-default text-faint hover:text-subtle focus-visible:text-subtle">
          <InfoIcon className="size-4" />
          <span className="sr-only">{FIELD_HINT[field]}</span>
        </span>
      </Tooltip>
    </span>
  );
}
