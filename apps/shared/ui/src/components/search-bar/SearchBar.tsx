import { SearchIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "../button/Button";
import classNames from "../../classnames";
import Tooltip from "../tooltip/Tooltip";

const SIZE = {
  sm: { width: "w-48", input: "h-8 pl-8 pr-8 text-[13px]", icon: "left-2.5 size-4", clear: "right-2.5" },
  md: { width: "w-56", input: "h-8 pl-9 pr-9 text-[13px]", icon: "left-3 size-4", clear: "right-3" },
  lg: { width: "w-64", input: "h-8 pl-10 pr-10 text-[13px]", icon: "left-3.5 size-4", clear: "right-3.5" },
} as const;

const VARIANTS = {
  default:
    "rounded-xl border border-edge bg-surface outline-none focus:border-accent focus:ring-1 focus:ring-accent [&::-webkit-search-cancel-button]:hidden",
  invisible: " outline-none ring-none [&::-webkit-search-cancel-button]:hidden",
};

interface ISearchBarProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  size?: keyof typeof SIZE;
  variant?: keyof typeof VARIANTS;
  noTrigger?: boolean;
  fullWidth?: boolean;
  autoFocus?: boolean;
}

const SearchBar: React.FC<ISearchBarProps> = ({
  value,
  onChange,
  label,
  placeholder,
  size = "md",
  noTrigger = false,
  fullWidth = false,
  variant = "default",
  autoFocus = !noTrigger,
}) => {
  const [open, setOpen] = useState(false);

  if (!noTrigger && !open && !value) {
    return (
      <Tooltip content={label}>
        <Button variant="secondary" size={size} shape="circle" aria-label={label} onClick={() => setOpen(true)}>
          <SearchIcon />
        </Button>
      </Tooltip>
    );
  }

  return (
    <div className={classNames("relative flex items-center", fullWidth && "w-full")}>
      <SearchIcon
        aria-hidden="true"
        className={classNames("pointer-events-none absolute text-subtle", SIZE[size].icon)}
      />
      <input
        autoComplete="off"
        autoFocus={autoFocus}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => !value && setOpen(false)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          onChange("");
          setOpen(false);
        }}
        className={classNames(VARIANTS[variant], SIZE[size].input, fullWidth ? "w-full" : SIZE[size].width)}
      />
      {value && (
        <button
          type="button"
          aria-label={label}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChange("")}
          className={classNames("absolute cursor-pointer text-subtle hover:text-ink", SIZE[size].clear)}
        >
          <XIcon className="size-4" />
        </button>
      )}
    </div>
  );
};

SearchBar.displayName = "SearchBar";
export default SearchBar;
