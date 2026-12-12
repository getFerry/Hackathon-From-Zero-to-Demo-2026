import { Undo2Icon } from "lucide-react";
import classNames from "@app/ui/classnames";
import { Table, TableCell, TableHead, TableHeader, TableRow } from "@app/ui/components/table/Table";
import { DecisionButtons } from "./DecisionButtons";
import { formatPercent } from "./format";
import type { Bucket, Decision, Item } from "./queries";

/**
 * Only the doubt bucket needs a human decision per row; "exists" and "new" are sure. A row that the user moved
 * there with a decision gets a single undo button, in an extra column that only exists when such a row is visible.
 */
const COLUMNS: Record<Bucket, string> = {
  exists: "6rem minmax(0,1fr) 9rem minmax(0,1.2fr) 3rem",
  doubt: "6rem minmax(0,1fr) 9rem minmax(0,1.2fr) 3rem 6.5rem",
  new: "6rem minmax(0,1fr) 9rem minmax(0,1.2fr)",
};
const UNDO_COLUMN = " 2.5rem";
const FLAGGED = "rounded bg-warn-soft px-1.5 py-0.5 text-warn-ink";

interface ReviewTableProps {
  bucket: Bucket;
  items: Item[];
  selectedKey: string | null;
  busy: boolean;
  onSelect: (key: string) => void;
  onDecide: (item: Item, decision: Decision) => void;
  onUndo: (item: Item) => void;
}

interface ReviewRowProps extends Omit<ReviewTableProps, "items" | "selectedKey"> {
  item: Item;
  undoable: boolean;
  selected: boolean;
}

/** What the old ERP says, plus why the engine and DeepSeek think what they think: shown on hover. */
function oldTitle(item: Item): string {
  return [item.explanation, item.judge_advice && `DeepSeek: ${item.judge_advice.explanation}`].filter(Boolean).join("\n");
}

function ReviewRow({ bucket, item, undoable, selected, busy, onSelect, onDecide, onUndo }: ReviewRowProps) {
  const candidate = item.candidates.at(0) ?? null;
  // A new article has no counterpart yet: the left side then shows what would be created.
  const shown =
    bucket === "new" || !candidate
      ? { number: "nieuw", description: item.old.description, ean: item.old.ean }
      : { number: candidate.bc_no, description: candidate.description, ean: candidate.ean };
  const flagged = bucket === "doubt";
  return (
    <TableRow
      onClick={() => onSelect(item.old_key)}
      className={classNames("cursor-pointer items-center", selected && "bg-accent-soft hover:bg-accent-soft")}
    >
      <TableCell mono className="text-subtle">{shown.number}</TableCell>
      <TableCell title={item.old.description} className="text-ink">
        <span className={classNames(flagged && FLAGGED)}>{shown.description}</span>
      </TableCell>
      <TableCell mono title={item.old.ean ?? undefined}>{shown.ean ?? "—"}</TableCell>
      <TableCell mono title={oldTitle(item)}>
        <span className={classNames(flagged && FLAGGED)}>
          {item.old.number} {item.old.description}
        </span>
      </TableCell>
      {bucket !== "new" && <TableCell align="end">{formatPercent(item.score)}</TableCell>}
      {bucket !== "doubt" && undoable && (
        <span className="flex justify-end">
          {item.decision && (
            <button
              type="button"
              aria-label="Ongedaan maken"
              title="Ongedaan maken"
              disabled={busy}
              onClick={() => onUndo(item)}
              className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-subtle hover:bg-backdrop disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2Icon className="size-4" />
            </button>
          )}
        </span>
      )}
      {bucket === "doubt" && (
        <DecisionButtons
          decision={item.decision} canConfirm={candidate !== null} busy={busy}
          onDecide={(decision) => onDecide(item, decision)} onUndo={() => onUndo(item)}
        />
      )}
    </TableRow>
  );
}

export function ReviewTable({ items, selectedKey, ...rowProps }: ReviewTableProps) {
  const undoable = rowProps.bucket !== "doubt" && items.some((item) => item.decision !== null);
  return (
    <Table columns={COLUMNS[rowProps.bucket] + (undoable ? UNDO_COLUMN : "")} className="flex-none rounded-none border-0">
      <TableHeader>
        <TableHead>No.</TableHead>
        <TableHead>Omschrijving</TableHead>
        <TableHead>EAN</TableHead>
        <TableHead>Oud artikel</TableHead>
        {rowProps.bucket !== "new" && <TableHead align="end">%</TableHead>}
        {rowProps.bucket === "doubt" && <TableHead>Match</TableHead>}
        {undoable && <TableHead>{""}</TableHead>}
      </TableHeader>
      {items.map((item) => (
        <ReviewRow key={item.old_key} item={item} undoable={undoable} selected={item.old_key === selectedKey} {...rowProps} />
      ))}
    </Table>
  );
}
