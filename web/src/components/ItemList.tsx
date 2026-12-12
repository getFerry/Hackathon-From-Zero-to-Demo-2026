import type { Item } from "../model";
import classNames from "../utils/classnames";
import { DecisionChip } from "./DecisionChip";
import { ScoreBar } from "./ScoreBar";

interface ItemListProps {
  items: Item[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
}

function ItemRow({ item, selected, onSelect }: { item: Item; selected: boolean; onSelect: (key: string) => void }) {
  return (
    <li>
      <button
        type="button"
        aria-current={selected}
        onClick={() => onSelect(item.old_key)}
        className={classNames(
          "flex w-full flex-col gap-1 border-b border-edge px-3 py-2 text-left hover:bg-surface-muted",
          selected && "bg-accent-soft hover:bg-accent-soft",
        )}
      >
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-medium">{item.old.description}</span>
          {item.decision && <DecisionChip decision={item.decision} />}
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className="text-xs text-ink-muted">{item.old.number}</span>
          <ScoreBar score={item.score} bucket={item.bucket} />
        </span>
      </button>
    </li>
  );
}

export function ItemList({ items, selectedKey, onSelect }: ItemListProps) {
  if (items.length === 0) {
    return <p className="rounded-xl border border-edge bg-surface p-6 text-sm text-ink-muted">Geen artikelen in deze bak.</p>;
  }
  return (
    <ul className="max-h-screen overflow-y-auto rounded-xl border border-edge bg-surface">
      {items.map((item) => (
        <ItemRow key={item.old_key} item={item} selected={item.old_key === selectedKey} onSelect={onSelect} />
      ))}
    </ul>
  );
}
