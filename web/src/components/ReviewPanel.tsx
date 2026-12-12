import { useState } from "react";
import { CheckIcon, TriangleAlertIcon } from "lucide-react";
import { DECISION_LABELS } from "../labels";
import type { Decision, Item } from "../model";
import classNames from "../utils/classnames";
import { useHotkeys } from "../hooks/useHotkeys";
import { formatPercent } from "../utils/format";
import { Button } from "./Button";
import { DecisionChip } from "./DecisionChip";

interface ReviewPanelProps {
  item: Item;
  busy: boolean;
  onDecide: (decision: Decision, bcNo?: string) => void;
  onUndo: () => void;
}

type FieldRow = { label: string; value: string | null; differs?: boolean };

function ArticleCard({ title, rows }: { title: string; rows: FieldRow[] }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-edge bg-surface p-3">
      <h3 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{title}</h3>
      <dl className="flex flex-col gap-1.5 text-sm">
        {rows.map((row) => (
          <div key={row.label} className={classNames("rounded px-1.5 py-0.5", row.differs && "bg-warn-soft")}>
            <dt className="text-xs text-ink-muted">{row.label}</dt>
            <dd>{row.value ?? "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function sameEan(a: string | null, b: string | null): boolean {
  return a === null || b === null || a === b;
}

export function ReviewPanel({ item, busy, onDecide, onUndo }: ReviewPanelProps) {
  // De parent geeft key={item.old_key}: bij een ander artikel begint de keuze opnieuw bij kandidaat 1.
  const [chosen, setChosen] = useState(0);
  const candidate = item.candidates.at(chosen) ?? null;
  const decided = item.decision !== null;
  const canAct = !busy && !decided;

  useHotkeys({
    y: () => canAct && candidate && onDecide("confirm", candidate.bc_no),
    n: () => canAct && onDecide("reject"),
    x: () => canAct && onDecide("new"),
    z: () => decided && !busy && onUndo(),
    "1": () => setChosen(0),
    "2": () => item.candidates.length > 1 && setChosen(1),
    "3": () => item.candidates.length > 2 && setChosen(2),
  });

  const oldRows: FieldRow[] = [
    { label: "Artikelnummer", value: item.old.number },
    { label: "Omschrijving", value: item.old.description },
    { label: "EAN", value: item.old.ean, differs: candidate ? !sameEan(item.old.ean, candidate.ean) : false },
    { label: "Eenheid", value: item.old.unit },
  ];
  const candidateRows: FieldRow[] = candidate
    ? [
        { label: "Artikelnummer", value: candidate.bc_no },
        { label: "Omschrijving", value: candidate.description },
        { label: "EAN", value: candidate.ean, differs: !sameEan(item.old.ean, candidate.ean) },
      ]
    : [];

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-edge bg-surface-muted p-4">
      <p className="text-sm">{item.explanation}</p>

      {item.candidates.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kandidaten">
          {item.candidates.map((c, i) => (
            <button
              key={c.bc_no}
              type="button"
              aria-pressed={i === chosen}
              onClick={() => setChosen(i)}
              className={classNames(
                "rounded-lg border px-2 py-1 text-xs",
                i === chosen ? "border-accent bg-accent-soft text-accent" : "border-edge-strong bg-surface text-ink-muted",
              )}
            >
              {i + 1}. {c.bc_no} · {formatPercent(c.score)}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <ArticleCard title="Oud artikel" rows={oldRows} />
        {candidate ? (
          <ArticleCard title="Kandidaat in Business Central" rows={candidateRows} />
        ) : (
          <section className="rounded-lg border border-dashed border-edge-strong p-3 text-sm text-ink-muted">
            Geen kandidaat in Business Central.
          </section>
        )}
      </div>

      {candidate && (candidate.reasons.length > 0 || candidate.vetoes.length > 0) && (
        <ul className="flex flex-col gap-1 text-sm">
          {candidate.reasons.map((reason) => (
            <li key={reason} className="flex items-center gap-2 text-good">
              <CheckIcon className="size-4" /> {reason}
            </li>
          ))}
          {candidate.vetoes.map((veto) => (
            <li key={veto} className="flex items-center gap-2 text-warn">
              <TriangleAlertIcon className="size-4" /> {veto}
            </li>
          ))}
        </ul>
      )}

      {decided && item.decision ? (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-surface p-3">
          <span className="flex items-center gap-2 text-sm">
            <DecisionChip decision={item.decision} />
            {item.decision === "confirm" && item.decision_bc_no ? `met ${item.decision_bc_no}` : DECISION_LABELS[item.decision]}
          </span>
          <Button onClick={onUndo} disabled={busy} shortcut="Z">Ongedaan maken</Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" disabled={!canAct || candidate === null} shortcut="Y"
            onClick={() => candidate && onDecide("confirm", candidate.bc_no)}>Bevestigen</Button>
          <Button variant="danger" disabled={!canAct} shortcut="N" onClick={() => onDecide("reject")}>Afwijzen</Button>
          <Button disabled={!canAct} shortcut="X" onClick={() => onDecide("new")}>Nieuw artikel</Button>
        </div>
      )}
    </div>
  );
}
