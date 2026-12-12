// A run: the items of a matching plus the decisions of the user. Runs live in memory: the database schema
// (packages/db) has no tables for them yet, so a run is gone when the server restarts.

import { buildArticles, type Article, type ColumnMap } from "./article";
import { matchArticles } from "./engine";
import type { Table } from "./ingest";
import { computeMetrics } from "./metrics";
import { buildTruth, type Truth } from "./truth";
import { formatNewItems, importEan, type NewItemFormat } from "./format";
import { addDeepSeekAdvice } from "./judge";
import type { Bucket, DecisionKind, Item, Metrics } from "./types";

export const DECISIONS = ["confirm", "reject", "new", "undo"] as const;
export type DecisionInput = (typeof DECISIONS)[number];

type Decision = { decision: DecisionKind; bc_no: string | null };
export type RunStatus = "running" | "done" | "failed";

const csvCell = (value: string) => (/[;"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
const csv = (rows: string[][]) => rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";

export class Run {
  status: RunStatus = "running";
  progress = 0;
  error: string | null = null;
  /** Optional steps that were skipped; the run still finished with the deterministic result. */
  warnings: string[] = [];
  seconds = 0;
  items: Item[] = [];
  truth: Truth | null = null;
  private readonly decisions = new Map<string, Decision>();
  /** Spellings already asked for, so a second download does not ask DeepSeek again. */
  private readonly spellings = new Map<string, NewItemFormat>();

  constructor(
    readonly ownerId: string,
    private readonly old: Article[],
    private readonly bc: Article[],
  ) {}

  /** Builds the articles (a bad column map throws right away) and starts matching in the background. */
  static start(ownerId: string, old: Table, bc: Table, columnMap: { old?: ColumnMap; bc?: ColumnMap }): Run {
    const run = new Run(ownerId, buildArticles(old, columnMap.old ?? {}), buildArticles(bc, columnMap.bc ?? {}));
    void run.work();
    return run;
  }

  private async work(): Promise<void> {
    const start = performance.now();
    try {
      const embeddingsRequested = process.env.MATCHING_EMBEDDINGS_ENABLED === "1";
      const embeddings = embeddingsRequested && Boolean(process.env.PERPLEXITY_API_KEY);
      if (embeddingsRequested && !embeddings) {
        this.warnings.push("Embeddings staan aan, maar PERPLEXITY_API_KEY ontbreekt: de matching draaide zonder semantische kandidaten.");
      }
      if (embeddings) this.progress = 0.02;
      const items = await matchArticles(
        this.old,
        this.bc,
        (fraction) => (this.progress = Math.min(embeddings ? 0.15 + fraction * 0.84 : fraction, 0.99)),
        { embeddings, ownerId: embeddings ? this.ownerId : undefined, onWarning: (message) => this.warnings.push(message) },
      );
      try {
        await addDeepSeekAdvice(items);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        console.warn("DeepSeek-advies overgeslagen:", reason);
        this.warnings.push(`DeepSeek-advies ontbreekt (deels): ${reason.slice(0, 200)}. De bakken en scores zijn niet beïnvloed.`);
      }
      this.truth = buildTruth(this.old.map((a) => a.number), this.bc.map((a) => a.number));
      this.seconds = (performance.now() - start) / 1000;
      this.items = items;
      [this.progress, this.status] = [1, "done"];
    } catch (error) {
      // Keep the error, or the status stays "running" forever.
      [this.error, this.status] = [error instanceof Error ? error.message : String(error), "failed"];
    }
  }

  /** The bucket an item is shown in: a confirmed item joins "exists", a new one joins "new"; a rejection stays put. */
  private shownBucket(item: Item): Bucket {
    const decision = this.decisions.get(item.old_key)?.decision;
    return decision === "confirm" ? "exists" : decision === "new" ? "new" : item.bucket;
  }

  view(bucket?: Bucket): Item[] {
    return this.items
      .filter((item) => !bucket || this.shownBucket(item) === bucket)
      .map((item) => {
        const d = this.decisions.get(item.old_key);
        return { ...item, decision: d?.decision ?? null, decision_bc_no: d?.bc_no ?? null };
      });
  }

  counts(): Record<Bucket, number> {
    const counts = { exists: 0, doubt: 0, new: 0 };
    for (const item of this.items) counts[this.shownBucket(item)]++;
    return counts;
  }

  decide(oldKey: string, decision: DecisionInput, bcNo?: string | null): boolean {
    const item = this.items.find((i) => i.old_key === oldKey);
    if (!item) return false;
    if (decision === "undo") this.decisions.delete(oldKey);
    else this.decisions.set(oldKey, { decision, bc_no: bcNo ?? (decision === "confirm" ? (item.candidates[0]?.bc_no ?? null) : null) });
    return true;
  }

  bulkConfirm(bucket: Bucket, minScore: number): number {
    let affected = 0;
    for (const item of this.items) {
      if (item.bucket === bucket && item.score >= minScore && item.candidates.length && !this.decisions.has(item.old_key)) {
        this.decisions.set(item.old_key, { decision: "confirm", bc_no: item.candidates[0].bc_no });
        affected++;
      }
    }
    return affected;
  }

  crosswalk(): string {
    const rows = [["oud_nummer", "bc_nummer", "score"]];
    for (const item of this.items) {
      const d = this.decisions.get(item.old_key);
      if (d?.decision !== "confirm") continue;
      const chosen = item.candidates.find((c) => c.bc_no === d.bc_no);
      rows.push([item.old_key, d.bc_no ?? "", chosen ? String(chosen.score) : ""]);
    }
    return csv(rows);
  }

  /** The new articles in BC spelling; the original description and unit stay next to it for checking. */
  async newItems(): Promise<string> {
    const fresh = this.items.filter((item) => {
      const d = this.decisions.get(item.old_key);
      return d ? d.decision === "reject" || d.decision === "new" : item.bucket === "new";
    });
    const missing = fresh.filter((item) => !this.spellings.has(item.old.number)).map((item) => item.old);
    for (const [number, spelling] of await formatNewItems(missing, this.bc)) this.spellings.set(number, spelling);
    const rows = [["oud_nummer", "omschrijving", "ean", "eenheid", "oud_omschrijving", "oud_eenheid"]];
    for (const { old } of fresh) {
      const spelling = this.spellings.get(old.number) ?? { description: old.description, unit: old.unit ?? "" };
      rows.push([old.number, spelling.description, importEan(old.ean), spelling.unit, old.description, old.unit ?? ""]);
    }
    return csv(rows);
  }

  metrics(): Metrics {
    return computeMetrics(this.items, this.truth, this.seconds);
  }
}
