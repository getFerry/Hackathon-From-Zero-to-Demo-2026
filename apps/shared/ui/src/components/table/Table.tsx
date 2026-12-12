import type { CSSProperties, ReactNode } from "react";
import classNames from "../../classnames";

interface ITableProps {
  columns: string;
  children: ReactNode;
  className?: string;
}

export const Table: React.FC<ITableProps> = ({ columns, children, className }) => (
  <div
    role="table"
    style={{ "--table-columns": columns } as CSSProperties}
    className={classNames(
      "min-h-0 flex-1 no-scrollbar overflow-y-auto rounded-control border border-line text-[12px]",
      className,
    )}
  >
    {children}
  </div>
);

export const TableHeader: React.FC<{ children: ReactNode }> = ({ children }) => (
  <div
    role="row"
    className="sticky top-0 z-20 grid grid-cols-(--table-columns) gap-3 border-b border-line bg-backdrop px-3 py-2 text-[12px] font-medium text-subtle"
  >
    {children}
  </div>
);

type Align = "start" | "end";

export const TableHead: React.FC<{ children: ReactNode; align?: Align }> = ({ children, align = "start" }) => (
  <span role="columnheader" className={classNames(align === "end" && "text-right")}>
    {children}
  </span>
);

export const TableRow: React.FC<{ children: ReactNode; className?: string; onClick?: () => void }> = ({
  children,
  className,
  onClick,
}) => (
  <div
    role="row"
    onClick={onClick}
    className={classNames(
      "grid grid-cols-(--table-columns) gap-3 border-t border-line-soft px-3 py-2 first:border-t-0 hover:bg-backdrop [contain-intrinsic-size:auto_36px] [content-visibility:auto]",
      className,
    )}
  >
    {children}
  </div>
);

interface ITableCellProps {
  children: ReactNode;
  mono?: boolean;
  title?: string | undefined;
  align?: Align;
  className?: string;
}

export const TableCell: React.FC<ITableCellProps> = ({ children, mono = false, title, align = "start", className }) => (
  <span
    role="cell"
    title={title}
    className={classNames(
      "min-w-0 truncate",
      mono ? "font-mono text-[12px] leading-5 text-ink" : "text-muted",
      align === "end" && "text-right tabular-nums",
      className,
    )}
  >
    {children}
  </span>
);

export const TableEmpty: React.FC<{ children: ReactNode }> = ({ children }) => (
  <p className="px-3 py-6 text-center text-subtle">{children}</p>
);

Table.displayName = "Table";
TableHeader.displayName = "TableHeader";
TableHead.displayName = "TableHead";
TableRow.displayName = "TableRow";
TableCell.displayName = "TableCell";
TableEmpty.displayName = "TableEmpty";
