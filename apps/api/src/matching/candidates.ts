// Finding candidates without a full cross table: an EAN index and an index on word prefixes.

import type { Article } from "./article";
import * as config from "./config";
import { fuzzy } from "./scoring";
import { isNumber } from "./text";

function keysOf(a: Article): Set<string> {
  const keys = new Set<string>();
  for (const { stem } of a.tokens) if (stem.length >= 2) keys.add(isNumber(stem) ? stem : stem.slice(0, 3));
  if (a.pack.amount !== null) keys.add(`pack:${a.pack.count}x${a.pack.amount}${a.pack.unit}`);
  return keys;
}

export class CandidateIndex {
  private readonly byEan = new Map<string, number[]>();
  private readonly postings = new Map<string, number[]>();
  private readonly votes: Float64Array;

  constructor(private readonly bc: Article[]) {
    this.votes = new Float64Array(bc.length);
    const push = (map: Map<string, number[]>, key: string, i: number) => {
      const list = map.get(key);
      if (list) list.push(i);
      else map.set(key, [i]);
    };
    bc.forEach((a, i) => {
      if (a.ean) push(this.byEan, a.ean, i);
      for (const key of keysOf(a)) push(this.postings, key, i);
    });
  }

  /** Positions in the BC list: all EAN hits plus the best text candidates. */
  candidates(old: Article): number[] {
    const found = old.ean ? [...(this.byEan.get(old.ean) ?? [])] : [];
    const lists = [...keysOf(old)]
      .map((key) => this.postings.get(key))
      .filter((list): list is number[] => !!list && list.length <= config.MAX_POSTING)
      .sort((a, b) => a.length - b.length)
      .slice(0, config.ROUTE_KEYS);
    const touched: number[] = [];
    for (const list of lists) {
      const weight = Math.log(1 + this.bc.length / list.length); // always above 0, also when every article has the key
      for (const i of list) {
        if (this.votes[i] === 0) touched.push(i);
        this.votes[i] += weight;
      }
    }
    const shortlist = touched.sort((a, b) => this.votes[b] - this.votes[a]).slice(0, config.PRESELECT);
    for (const i of touched) this.votes[i] = 0;
    const known = new Set(found);
    const ranked = shortlist
      .map((i) => [i, fuzzy(old, this.bc[i])] as const)
      .sort((a, b) => b[1] - a[1]);
    for (const [i] of ranked) if (!known.has(i)) found.push(i);
    return found;
  }
}
