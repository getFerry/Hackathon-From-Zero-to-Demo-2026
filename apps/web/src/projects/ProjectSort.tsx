import { ArrowUpDownIcon } from "lucide-react";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import {
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@app/ui/components/dropdown-menu/DropdownMenu";
import { SORT_LABEL, SORTS, type ProjectSortKey } from "./sort";

interface ProjectSortProps {
  value: ProjectSortKey;
  onChange: (value: ProjectSortKey) => void;
}

export function ProjectSort({ value, onChange }: ProjectSortProps) {
  return (
    <DropdownMenu
      align="end"
      tooltip="Sort"
      className="w-52 rounded-2xl"
      trigger={
        <BaseButton variant="secondary" size="sm" shape="circle" aria-label={`Sort: ${SORT_LABEL[value]}`}>
          <ArrowUpDownIcon />
        </BaseButton>
      }
    >
      <DropdownMenuRadioGroup value={value} onValueChange={(v) => onChange(v as ProjectSortKey)}>
        {SORTS.map((key) => (
          <DropdownMenuRadioItem key={key} value={key}>
            {SORT_LABEL[key]}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}
