import type { SourceColumn } from "./sources";

interface IColumnHeaderProps {
  displayName: string;
  column?: SourceColumn;
  onColumn: (column: SourceColumn) => void;
}

const ColumnHeader: React.FC<IColumnHeaderProps> = ({ displayName, column, onColumn }) => {
  if (!column) return <span>{displayName}</span>;
  return (
    <button
      type="button"
      onClick={() => onColumn(column)}
      className="flex w-full cursor-pointer items-center gap-1.5 text-left hover:text-accent-ink"
    >
      <span className="truncate">{displayName}</span>
    </button>
  );
};
ColumnHeader.displayName = "ColumnHeader";
export default ColumnHeader;
