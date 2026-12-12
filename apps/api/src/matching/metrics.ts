// Figures from the items of a run, measured against the answer key when there is one.

import type { Truth } from "./truth";
import type { Item, Metrics } from "./types";

const top = (item: Item) => item.candidates[0]?.bc_no;

/** The fields of docs/CONTRACT.md. Without an answer key precision, recall and wrong_auto are null. */
export function computeMetrics(items: Item[], truth: Truth | null, seconds: number): Metrics {
  const round = (x: number, digits: number) => Math.round(x * 10 ** digits) / 10 ** digits;
  const metrics: Metrics = {
    precision: null,
    recall: null,
    wrong_auto: null,
    review_share: round(items.filter((i) => i.bucket === "doubt").length / (items.length || 1), 4),
    seconds: round(seconds, 1),
    tokens: 0,
  };
  if (!truth) return metrics;
  const isRight = (item: Item) => truth.get(item.old.number)?.has(top(item) ?? "") ?? false;
  const exists = items.filter((i) => i.bucket === "exists");
  const right = exists.filter(isRight).length;
  const paired = items.filter((i) => truth.get(i.old.number)?.size);
  const found = paired.filter((i) => i.bucket !== "new" && isRight(i)).length;
  return {
    ...metrics,
    precision: exists.length ? round(right / exists.length, 4) : null,
    recall: paired.length ? round(found / paired.length, 4) : null,
    wrong_auto: exists.length - right,
  };
}
