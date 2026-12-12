// The matching itself: per old article find candidates, compare, rank and put it in a bucket.

import { assignBrands, findBrands, type Article } from "./article";
import { CandidateIndex } from "./candidates";
import * as config from "./config";
import { compare, type Comparison } from "./scoring";
import type { Bucket, Item } from "./types";

function bucketOf(best: Comparison | undefined): Bucket {
  if (!best || best.score < config.NEW_BELOW) return "new";
  if (best.vetoes.length || best.score < config.EXISTS_MIN_SCORE) return "doubt";
  if (best.eanEqual) return best.text >= config.EXISTS_EAN_MIN_TEXT ? "exists" : "doubt";
  if (config.NEEDS_EAN_WHEN_UNCLEAR && best.unclear) return "doubt";
  return best.text >= config.EXISTS_TEXT_ONLY_MIN ? "exists" : "doubt";
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function explain(bucket: Bucket, best: Comparison | undefined): string {
  if (bucket === "new" || !best) return "Geen geloofwaardige kandidaat in BC.";
  if (best.vetoes.length) return `Lijkt op ${best.bc.number}, maar: ${lowerFirst(best.vetoes[0])}.`;
  if (bucket === "exists") return `${capitalize(best.reasons.slice(0, 2).map(lowerFirst).join(" en "))}.`;
  if (best.eanEqual) return "Zelfde EAN, maar de omschrijving komt te weinig overeen.";
  return "Geen sluitend bewijs: score of omschrijving is te zwak voor een automatische koppeling.";
}

function toItem(old: Article, ranked: Comparison[]): Item {
  const best = ranked[0];
  const bucket = bucketOf(best);
  return {
    old_key: old.key,
    old: { number: old.number, description: old.description, ean: old.ean ?? (old.eanRaw || null), unit: old.unitRaw || null },
    bucket,
    score: best?.score ?? 0,
    explanation: explain(bucket, best),
    decision: null,
    candidates:
      bucket === "new"
        ? []
        : ranked.map((c) => ({
            bc_no: c.bc.number,
            description: c.bc.description,
            ean: c.bc.ean ?? (c.bc.eanRaw || null),
            score: c.score,
            reasons: c.reasons,
            vetoes: c.vetoes,
          })),
  };
}

const yieldToEventLoop = () => new Promise<void>((resolve) => setImmediate(resolve));

/**
 * Items in the shape of docs/CONTRACT.md. The loop hands control back to the event loop every
 * `CHUNK` articles, so the server keeps answering (progress polling) while a run is busy.
 */
const CHUNK = 50;

export async function matchArticles(
  old: Article[],
  bc: Article[],
  onProgress?: (fraction: number) => void,
): Promise<Item[]> {
  const brands = findBrands(old, bc);
  assignBrands(old, brands);
  assignBrands(bc, brands);
  const index = new CandidateIndex(bc);
  const items: Item[] = [];
  for (const [n, article] of old.entries()) {
    const ranked = index
      .candidates(article)
      .map((i) => compare(article, bc[i]))
      .sort((a, b) => Number(a.vetoes.length > 0) - Number(b.vetoes.length > 0) || b.score - a.score)
      .slice(0, config.TOP_K);
    items.push(toItem(article, ranked));
    if ((n + 1) % CHUNK === 0) {
      onProgress?.((n + 1) / old.length);
      await yieldToEventLoop();
    }
  }
  onProgress?.(1);
  return items;
}
