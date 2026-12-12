import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../button/Button";
import { DropdownMenu } from "../dropdown-menu/DropdownMenu";

interface ISplitButtonProps {
  children: ReactNode;
  onClick: () => void;
  iconLeft?: ReactNode;
  loading?: boolean;
  /** Only the main button: the menu stays open to use. */
  disabled?: boolean;
  title?: string;
  menuLabel: string;
  /** The menu's items: `DropdownMenuItem`s, labels and separators. */
  menu: ReactNode;
}

/** A main action with a menu of related ones in the chevron next to it. */
const SplitButton: React.FC<ISplitButtonProps> = ({
  children,
  onClick,
  iconLeft,
  loading,
  disabled,
  title,
  menuLabel,
  menu,
}) => (
  <div className="inline-flex items-center">
    <Button iconLeft={iconLeft} loading={loading} disabled={disabled} title={title} onClick={onClick} className="rounded-r-none">
      {children}
    </Button>
    <span aria-hidden="true" className="h-4 w-px bg-on-primary/30" />
    <DropdownMenu
      align="end"
      className="w-72 rounded-2xl"
      trigger={
        <Button aria-label={menuLabel} className="rounded-l-none px-2">
          <ChevronDownIcon />
        </Button>
      }
    >
      {menu}
    </DropdownMenu>
  </div>
);

SplitButton.displayName = "SplitButton";
export default SplitButton;
