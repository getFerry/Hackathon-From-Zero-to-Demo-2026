import { BaseButton } from "@app/ui/components/button/BaseButton";
import { Button } from "@app/ui/components/button/Button";
import { CheckIcon, TriangleAlertIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";
import { ArticleCard, type FieldRow } from "./ArticleCard";
import { DecisionChip } from "./DecisionChip";
import { formatPercent } from "./format";
import { DECISION_LABELS } from "./labels";
import { KeyHint } from "./KeyHint";
import type { Decision, Item } from "./queries";
import { useHotkeys } from "./useHotkeys";

const SHOWN_CANDIDATES = 3;

interface ReviewPanelProps {
  item: Item;
  busy: boolean;
  onDecide: (decision: Decision, bcNo?: string) => void;
  onUndo: () => void;
}

/** A missing EAN on either side proves nothing, so only two different EANs count as a difference. */
const eansDiffer = (a: string | null, b: string | null) => a !== null && b !== null && a !== b;

/** Old article left, best candidate right, differences marked. The parent gives key={item.old_key}, so a new article starts at candidate 1. */
export function ReviewPanel({ item, busy, onDecide, onUndo }: ReviewPanelProps) {
  const [chosen, setChosen] = useState(0);
  const shown = item.candidates.slice(0, SHOWN_CANDIDATES);
  const candidate = shown.at(chosen) ?? null;
  const decided = item.decision !== null;
  const canAct = !busy && !decided;

  useHotkeys({
    y: () => canAct && candidate && onDecide("confirm", candidate.bc_no),
    n: () => canAct && onDecide("reject"),
    x: () => canAct && onDecide("new"),
    z: () => decided && !busy && onUndo(),
    "1": () => setChosen(0),
    "2": () => shown.length > 1 && setChosen(1),
    "3": () => shown.length > 2 && setChosen(2),
  });

  const eanDiffers = candidate ? eansDiffer(item.old.ean, candidate.ean) : false;
  const oldRows: FieldRow[] = [
    { label: "Artikelnummer", value: item.old.number },
    { label: "Omschrijving", value: item.old.description },
    { label: "EAN", value: item.old.ean, differs: eanDiffers },
    { label: "Eenheid", value: item.old.unit },
  ];
  const candidateRows: FieldRow[] = candidate
    ? [
        { label: "Artikelnummer", value: candidate.bc_no },
        { label: "Omschrijving", value: candidate.description },
        { label: "EAN", value: candidate.ean, differs: eanDiffers },
      ]
    : [];

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-line bg-backdrop p-4">
      <p className="text-[13px] text-body">{item.explanation}</p>
      {item.judge_advice && (
        <p className="text-[12px] text-muted">
          DeepSeek-advies (ter controle): {item.judge_advice.recommendation.replace("_", " ")}
          {item.judge_advice.bc_no ? ` — ${item.judge_advice.bc_no}` : ""}. {item.judge_advice.explanation}
        </p>
      )}

      {shown.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kandidaten">
          {shown.map((c, i) => (
            <BaseButton
              key={c.bc_no}
              variant={i === chosen ? "primary" : "secondary"}
              size="sm"
              aria-pressed={i === chosen}
              onClick={() => setChosen(i)}
            >
              {i + 1}. {c.bc_no} · {formatPercent(c.score)}
            </BaseButton>
          ))}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <ArticleCard title="Oud artikel" rows={oldRows} />
        {candidate ? (
          <ArticleCard title="Kandidaat in Business Central" rows={candidateRows} />
        ) : (
          <div className="flex items-center justify-center rounded-3xl border-[1.5px] border-dashed border-edge-strong p-4 text-[12px] text-muted">
            Geen kandidaat in Business Central.
          </div>
        )}
      </div>

      {candidate && (candidate.reasons.length > 0 || candidate.vetoes.length > 0) && (
        <ul className="flex flex-col gap-1.5 text-[13px]">
          {candidate.reasons.map((reason) => (
            <li key={reason} className="flex items-center gap-2 text-success-ink">
              <CheckIcon className="size-4 shrink-0 text-success" aria-hidden="true" /> {reason}
            </li>
          ))}
          {candidate.vetoes.map((veto) => (
            <li key={veto} className="flex items-center gap-2 text-warn-ink">
              <TriangleAlertIcon className="size-4 shrink-0 text-warn" aria-hidden="true" /> {veto}
            </li>
          ))}
        </ul>
      )}

      {item.decision ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-surface px-3 py-2.5">
          <span className="flex items-center gap-2 text-[13px] text-ink">
            <DecisionChip decision={item.decision} />
            {item.decision === "confirm" && item.decision_bc_no ? `met ${item.decision_bc_no}` : DECISION_LABELS[item.decision]}
          </span>
          <Button variant="secondary" size="sm" iconLeft={<Undo2Icon />} disabled={busy} onClick={onUndo}>
            Ongedaan maken <KeyHint>Z</KeyHint>
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button disabled={!canAct || candidate === null} onClick={() => candidate && onDecide("confirm", candidate.bc_no)}>
            Bevestigen <KeyHint>Y</KeyHint>
          </Button>
          <Button variant="secondary" disabled={!canAct} onClick={() => onDecide("reject")}>
            Afwijzen <KeyHint>N</KeyHint>
          </Button>
          <Button variant="secondary" disabled={!canAct} onClick={() => onDecide("new")}>
            Nieuw artikel <KeyHint>X</KeyHint>
          </Button>
        </div>
      )}
    </div>
  );
}
