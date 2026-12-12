import classNames from "@app/ui/classnames";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { useEffect, useRef } from "react";
import { DecisionChip } from "./DecisionChip";
import type { Item } from "./queries";
import { ScoreBar } from "./ScoreBar";

interface ItemListProps {
  items: Item[];
  selectedKey: string | null;
  emptyText: string;
  onSelect: (key: string) => void;
}

function ItemRow({ item, selected, onSelect }: { item: Item; selected: boolean; onSelect: (key: string) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  // J/K move the selection by keyboard: keep the selected row in view.
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  return (
    <li>
      <button
        ref={ref}
        type="button"
        aria-current={selected || undefined}
        onClick={() => onSelect(item.old_key)}
        className={classNames(
          "flex w-full cursor-pointer flex-col gap-1.5 border-b border-line-soft px-3 py-2.5 text-left outline-none",
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
          selected ? "bg-accent-soft" : "hover:bg-backdrop",
        )}
      >
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-[13px] font-medium text-ink">{item.old.description}</span>
          {item.decision && <DecisionChip decision={item.decision} />}
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[12px] text-subtle">{item.old.number}</span>
          <ScoreBar score={item.score} bucket={item.bucket} />
        </span>
      </button>
    </li>
  );
}

export function ItemList({ items, selectedKey, emptyText, onSelect }: ItemListProps) {
  if (items.length === 0) {
    return (
      <div className="flex rounded-control border border-line bg-surface p-6">
        <EmptyFallback size="sm" title={emptyText} />
      </div>
    );
  }
  return (
    <ul className="max-h-160 overflow-y-auto rounded-control border border-line bg-surface">
      {items.map((item) => (
        <ItemRow key={item.old_key} item={item} selected={item.old_key === selectedKey} onSelect={onSelect} />
      ))}
    </ul>
  );
}
