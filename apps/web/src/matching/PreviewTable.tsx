import { Table, TableCell, TableHead, TableHeader, TableRow } from "@app/ui/components/table/Table";
import type { Preview } from "./queries";

export function PreviewTable({ names, rows }: Preview) {
  return (
    <Table columns={`repeat(${names.length}, minmax(7rem, 1fr))`} className="max-h-60 flex-none">
      <TableHeader>
        {names.map((name, i) => (
          <TableHead key={i}>{name}</TableHead>
        ))}
      </TableHeader>
      {rows.map((row, i) => (
        <TableRow key={i}>
          {row.map((cell, j) => (
            <TableCell key={j} title={cell}>
              {cell}
            </TableCell>
          ))}
        </TableRow>
      ))}
    </Table>
  );
}
