import { ListFilterIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../button/Button";
import {
  DropdownMenu,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "../dropdown-menu/DropdownMenu";

export interface FilterOption<T extends string> {
  value: T;
  label: string;
}

interface IFilterOptionsProps<T extends string> {
  /** Heading of the menu and name of the button. */
  label: string;
  value: T;
  options: readonly FilterOption<T>[];
  onChange: (value: T) => void;
  icon?: ReactNode;
}

export function FilterOptions<T extends string>({ label, value, options, onChange, icon }: IFilterOptionsProps<T>) {
  return (
    <DropdownMenu
      trigger={
        <Button variant="secondary" shape="circle" aria-label={label}>
          {icon ?? <ListFilterIcon />}
        </Button>
      }
      tooltip={label}
      align="end"
      className="w-52"
    >
      <DropdownMenuLabel>{label}</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as T)}>
        {options.map((option) => (
          <DropdownMenuRadioItem key={option.value} value={option.value}>
            {option.label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}
