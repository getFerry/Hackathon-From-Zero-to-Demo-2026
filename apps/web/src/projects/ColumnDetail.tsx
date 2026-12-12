import type { ReactNode } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@app/ui/components/button/Button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@app/ui/components/dialog/Dialog";
import { Table, TableCell, TableHead, TableHeader, TableRow } from "@app/ui/components/table/Table";
import { visibleText, type SourceColumn } from "./sources";

const number = (value: number) => value.toLocaleString("en");

function share(part: number, whole: number): string {
  if (whole === 0) return "0%";
  const percent = (100 * part) / whole;
  return `${percent > 0 && percent < 1 ? percent.toFixed(1) : Math.round(percent)}%`;
}

export function ColumnDetail({
  column,
  source,
  columnCount,
  onClose,
}: {
  column: SourceColumn | null;
  source: string;
  columnCount: number;
  onClose: () => void;
}) {
  return (
    <Dialog open={column !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sheet" className="no-scrollbar">
        {column && <Profile column={column} source={source} columnCount={columnCount} />}
      </DialogContent>
    </Dialog>
  );
}

function Profile({ column, source, columnCount }: { column: SourceColumn; source: string; columnCount: number }) {
  const profile = column.profile;
  const filled = profile.row_count - profile.empty_count;

  return (
    <div className="flex h-full flex-col gap-5 p-5 px-8">
      <header className="flex flex-col gap-3 border-b border-line pb-3">
        <div className="flex flex-row items-start justify-between">
          <div className="flex flex-col gap-2">
            <p className="truncate text-[12px] text-faint lowercase">
              {source} · column {column.index + 1} of {columnCount}
            </p>
            <DialogTitle className="truncate font-mono text-base font-medium">{column.name}</DialogTitle>
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label="Close" className="shrink-0 text-muted">
              <XIcon className="size-4" />
            </Button>
          </DialogClose>
        </div>
      </header>

      <div className="no-scrollbar flex-1 space-y-6 overflow-y-auto">
        <dl className="grid grid-cols-2 gap-2.5">
          <Stat label="Filled" value={number(filled)} detail={share(filled, profile.row_count)} />
          <Stat
            label="Empty"
            value={number(profile.empty_count)}
            detail={share(profile.empty_count, profile.row_count)}
          />
          <Stat
            label="Distinct"
            value={number(profile.distinct_count)}
            detail={share(profile.distinct_count, filled)}
          />
          <Stat
            label="Length"
            value={
              profile.min_length === null
                ? "–"
                : `${profile.min_length} / ${profile.avg_length ?? "–"} / ${profile.max_length ?? "–"}`
            }
            detail="min / avg / max"
          />
        </dl>

        {profile.patterns.length > 0 && (
          <Section title="Patterns" note="A is a letter, 9 a digit.">
            <Table columns="9fr 3fr 8fr">
              <TableHeader>
                <TableHead>Pattern</TableHead>
                <TableHead align="end">Count</TableHead>
                <TableHead>Example</TableHead>
              </TableHeader>
              {profile.patterns.map((pattern) => (
                <TableRow key={pattern.pattern}>
                  <TableCell mono title={pattern.pattern} className="whitespace-pre">
                    {visibleText(pattern.pattern)}
                  </TableCell>
                  <TableCell align="end">{number(pattern.count)}</TableCell>
                  <TableCell mono title={pattern.example} className="whitespace-pre text-subtle">
                    {visibleText(pattern.example)}
                  </TableCell>
                </TableRow>
              ))}
            </Table>
          </Section>
        )}

        {profile.top_values.length > 0 && (
          <Section title="Most common values">
            <Table columns="1fr 4.5rem 4.5rem">
              <TableHeader>
                <TableHead>Value</TableHead>
                <TableHead align="end">Count</TableHead>
                <TableHead align="end">Share</TableHead>
              </TableHeader>
              {profile.top_values.map((value) => (
                <TableRow key={value.value}>
                  <TableCell mono title={value.value} className="whitespace-pre">
                    {visibleText(value.value)}
                  </TableCell>
                  <TableCell align="end">{number(value.count)}</TableCell>
                  <TableCell align="end" className="text-subtle">
                    {share(value.count, filled)}
                  </TableCell>
                </TableRow>
              ))}
            </Table>
          </Section>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-edge px-3 py-2.5">
      <dt className="text-[12px] text-subtle">{label}</dt>
      <dd className="text-[15px] font-semibold tabular-nums">{value}</dd>
      <dd className="text-[12px] text-subtle">{detail}</dd>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-[12px] font-semibold text-muted">{title}</h3>
      {note && <p className="text-[12px] text-subtle">{note}</p>}
      {children}
    </section>
  );
}
