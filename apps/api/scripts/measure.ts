// Runs the matching on the KTG files (ERP-NL against ERP-BE) without the server and measures it against the
// answer key. Usage, from apps/api:  pnpm measure
//
// Switches (all optional, default = the production configuration):
//   MEASURE_EMBEDDINGS=0            run without embeddings (the baseline; needs no API key or database)
//   MEASURE_EMBEDDING_WEIGHT=0.05   override WEIGHTS.embedding for this run only
//   MEASURE_OUT=/path/run.json      write the report there instead of last_metrics.json
//   MEASURE_WITHOUT_KEYS=1          hide the EAN and vendor article columns: the situation embeddings are meant for

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildArticles, type Article } from "../src/matching/article";
import * as config from "../src/matching/config";
import { EMBEDDING_MODEL } from "../src/matching/embeddings";
import { matchArticles } from "../src/matching/engine";
import { parseDelimited, readTable } from "../src/matching/ingest";
import { computeMetrics } from "../src/matching/metrics";
import { normalizeEan } from "../src/matching/normalize";
import { buildTruth, type Truth } from "../src/matching/truth";
import type { Item } from "../src/matching/types";

const ktg = (path: string) => fileURLToPath(new URL(`../../../data/ktg/${path}`, import.meta.url));
const OLD_FILE = ktg("bronnen/erp_nl/artikelen.txt");
const BC_FILE = ktg("bronnen/erp_be/artikelen.csv");
const OLD_MAP = { number: "Artikelcode", description: "Omschrijving", ean: "Barcode", unit: "Eenheid", vendor_article: "Artikelcode leverancier", weight: "Gewicht (g)", price: "Verkoopprijs", price_unit: "Prijseenheid" };
const BC_MAP = { number: "ARTNR", description: "OMSCHR1", ean: "EAN", unit: "EENHEID", vendor_article: "LEVARTNR", weight: "GEWICHT", price: "VERKOOPPRIJS", price_unit: "PRIJSPER" };
const OUT = process.env.MEASURE_OUT ?? fileURLToPath(new URL("last_metrics.json", import.meta.url));
const EMBEDDINGS = process.env.MEASURE_EMBEDDINGS !== "0";
const WITHOUT_KEYS = process.env.MEASURE_WITHOUT_KEYS === "1";
const HARD_KEYS = new Set(["ean", "vendor_article"]);
const visible = (map: Record<string, string>) =>
  WITHOUT_KEYS ? Object.fromEntries(Object.entries(map).filter(([field]) => !HARD_KEYS.has(field))) : map;
// embeddingsRequired: a failing embedding step must stop the measurement, not quietly turn it into the baseline.
const MATCH_OPTIONS = { embeddings: EMBEDDINGS, embeddingsRequired: true, ownerId: EMBEDDINGS ? "ground-truth-measure" : undefined };
if (process.env.MEASURE_EMBEDDING_WEIGHT !== undefined) {
  // WEIGHTS is `as const` for the compiler only; a measurement run may change it without editing config.ts.
  (config.WEIGHTS as unknown as Record<string, number>).embedding = Number(process.env.MEASURE_EMBEDDING_WEIGHT);
}
const PIK_OLD = ktg("../Pik&Trik/old/old_items.csv");
const PIK_CLEAN = ktg("../Pik&Trik/clean/clean_items.csv");
const PIK_TRUTH = ktg("../Pik&Trik/ground_thruth/ground_thruth.csv");
const ARTICLE_ID = /^I\d{6}$/; // golden_id of an article

const load = async (path: string, map: Record<string, string>) =>
  buildArticles(await readTable(readFileSync(path)), map);
const top = (item: Item) => item.candidates[0]?.bc_no;

/** Article traps from the answer key. valstrikken_dedup.csv only holds customers and vendors. */
function trapReport(items: Item[], truth: Truth, old: Article[], bc: Article[]) {
  const rows = parseDelimited(readFileSync(ktg("antwoordsleutel/valstrikken_dedup.csv"), "utf-8"), ",").slice(1);
  const articleRows = rows.filter((r) => ARTICLE_ID.test(r[1] ?? "") || ARTICLE_ID.test(r[2] ?? "")).length;
  const bcByEan = new Map<string, Set<string>>();
  const bcByNumber = new Map(bc.map((a) => [a.number, a]));
  for (const a of bc) if (a.ean) bcByEan.set(a.ean, (bcByEan.get(a.ean) ?? new Set()).add(a.number));
  const oldByNumber = new Map(old.map((a) => [a.number, a]));
  const eanCollision = new Set(
    items
      .filter((i) => {
        const hits = bcByEan.get(oldByNumber.get(i.old.number)?.ean ?? "");
        return hits && ![...hits].some((n) => truth.get(i.old.number)?.has(n));
      })
      .map((i) => i.old_key),
  );
  const unpaired = new Set(items.filter((i) => !truth.get(i.old.number)?.size).map((i) => i.old_key));
  const inExists = (keys: Set<string>) => items.filter((i) => i.bucket === "exists" && keys.has(i.old_key)).length;
  const collisionExamples = items.filter((i) => i.bucket === "exists" && eanCollision.has(i.old_key)).slice(0, 10).map((i) => {
    const a = oldByNumber.get(i.old.number)!;
    const chosen = bcByNumber.get(top(i) ?? "");
    return { old: `${a.number} ${a.description}`, old_vendor_article: a.vendorArticle, top: top(i), top_vendor_article: chosen?.vendorArticle,
      ean_equal: i.candidates[0]?.reasons.includes("EAN gelijk"), truth: [...(truth.get(i.old.number) ?? [])] };
  });
  const collisionAuto = items.filter((i) => i.bucket === "exists" && eanCollision.has(i.old_key));
  const collisionCorrect = collisionAuto.filter((i) => truth.get(i.old.number)?.has(top(i) ?? ""));
  return {
    valstrikken_dedup_article_rows: articleRows,
    ean_collision_items: eanCollision.size,
    ean_collision_in_exists: inExists(eanCollision),
    ean_collision_correct_in_exists: collisionCorrect.length,
    ean_collision_wrong_in_exists: collisionAuto.length - collisionCorrect.length,
    unpaired_items: unpaired.size,
    unpaired_in_exists: inExists(unpaired),
    collision_examples: collisionExamples,
  };
}

/** Where are the missed pairs? Grouped by the state of the EANs on both sides. */
function missReport(items: Item[], truth: Truth, old: Article[], bc: Article[]) {
  const oldByNumber = new Map(old.map((a) => [a.number, a]));
  const bcByNumber = new Map(bc.map((a) => [a.number, a]));
  const groups = new Map<string, number>();
  const examples = new Map<string, object[]>();
  for (const item of items) {
    const correct = truth.get(item.old.number);
    if (!correct?.size || (item.bucket !== "new" && correct.has(top(item) ?? ""))) continue;
    const a = oldByNumber.get(item.old.number)!;
    const b = bcByNumber.get([...correct].sort()[0])!;
    const group = `oud EAN ${normalizeEan(a.eanRaw)[1]}, BC EAN ${normalizeEan(b.eanRaw)[1]}, bak ${item.bucket}`;
    groups.set(group, (groups.get(group) ?? 0) + 1);
    const list = examples.get(group) ?? [];
    list.push({
      oud: `${a.number} ${a.description}`,
      bc_juist: `${b.number} ${b.description}`,
      bc_top: item.candidates[0] ? `${top(item)} ${item.candidates[0].description}` : null,
    });
    examples.set(group, list);
  }
  const sorted = [...groups].sort((x, y) => y[1] - x[1]);
  return {
    groepen: Object.fromEntries(sorted),
    voorbeelden: Object.fromEntries(sorted.slice(0, 3).map(([g]) => [g, examples.get(g)!.slice(0, 10)])),
  };
}

async function main() {
  const [old, bc] = [await load(OLD_FILE, visible(OLD_MAP)), await load(BC_FILE, visible(BC_MAP))];
  const start = performance.now();
  const items = await matchArticles(old, bc, undefined, MATCH_OPTIONS);
  const seconds = (performance.now() - start) / 1000;
  const truth = buildTruth(old.map((a) => a.number), bc.map((a) => a.number));
  if (!truth) throw new Error("De antwoordsleutel herkent deze bestanden niet.");
  const metrics = computeMetrics(items, truth, seconds);
  const pikOld = await load(PIK_OLD, visible({ number: "Artnr", description: "Omschrijving", ean: "Ean", unit: "Eenh", price: "Verkoopprijs" }));
  const pikClean = await load(PIK_CLEAN, visible({ number: "artikelnr", description: "omschrijving", ean: "ean13", unit: "eenheid", price: "verkoopprijs" }));
  const pikLinks = parseDelimited(readFileSync(PIK_TRUTH, "utf-8"), ";").slice(1);
  const pikTruth = new Map(pikLinks.map(([oldNo, cleanNo]) => [oldNo, new Set(cleanNo === "geen_match" ? [] : [cleanNo])]));
  const pikStart = performance.now();
  const pikItems = await matchArticles(pikOld, pikClean, undefined, MATCH_OPTIONS);
  const pikSeconds = (performance.now() - pikStart) / 1000;
  const pikMetrics = computeMetrics(pikItems, pikTruth, pikSeconds);
  const pikLookup = new Map(pikItems.map((item) => [item.old.number, item]));
  const pikExpected = pikLinks.filter(([, target]) => target !== "geen_match");
  const pikExactTop = pikExpected.filter(([oldNo, target]) => pikLookup.get(oldNo)?.candidates[0]?.bc_no === target).length;
  const pikAutoWrong = pikItems.filter((item) => item.bucket === "exists" && !pikTruth.get(item.old.number)?.has(item.candidates[0]?.bc_no ?? ""));
  const pikFalseExisting = pikItems.filter((item) => !pikTruth.get(item.old.number)?.size && item.bucket === "exists").length;
  const pikMissExamples = pikExpected.filter(([oldNo, target]) => pikLookup.get(oldNo)?.candidates[0]?.bc_no !== target)
    .map(([oldNo, target]) => ({ old: oldNo, expected: target, bucket: pikLookup.get(oldNo)?.bucket,
      top: pikLookup.get(oldNo)?.candidates[0]?.bc_no ?? null, description: pikOld.find((a) => a.number === oldNo)?.description,
      candidates: pikLookup.get(oldNo)?.candidates.map((c) => ({ number: c.bc_no, score: c.score, vetoes: c.vetoes })) }));
  const counts = { exists: 0, doubt: 0, new: 0 };
  for (const i of items) counts[i.bucket]++;
  const report = {
    // What produced these numbers, so a later edit of config.ts can never be mistaken for this run.
    run: {
      generated_at: new Date().toISOString(),
      embeddings: EMBEDDINGS,
      without_ean_and_vendor_article: WITHOUT_KEYS,
      embedding_model: EMBEDDINGS ? EMBEDDING_MODEL : null,
      embedding_top_k: config.EMBEDDING_TOP_K,
      weights: { ...config.WEIGHTS },
      thresholds: {
        exists_min_score: config.EXISTS_MIN_SCORE,
        exists_ean_min_text: config.EXISTS_EAN_MIN_TEXT,
        exists_text_only_min: config.EXISTS_TEXT_ONLY_MIN,
        new_below: config.NEW_BELOW,
        veto_cap: config.VETO_CAP,
      },
    },
    ...metrics,
    old_articles: old.length,
    bc_articles: bc.length,
    counts,
    traps: trapReport(items, truth, old, bc),
    misses: missReport(items, truth, old, bc),
    wrong_auto_examples: items
      .filter((i) => i.bucket === "exists" && !truth.get(i.old.number)?.has(top(i) ?? ""))
      .slice(0, 20)
      .map((i) => ({ oud: `${i.old.number} ${i.old.description}`, bc: `${top(i)} ${i.candidates[0].description}`, score: i.score })),
    pik_trik: {
      old_articles: pikOld.length,
      clean_articles: pikClean.length,
      truth_rows: pikLinks.length,
      linked_articles: pikExpected.length,
      metrics: pikMetrics,
      exact_top1: pikExactTop,
      exact_top1_recall: Number((pikExactTop / (pikExpected.length || 1)).toFixed(4)),
      wrong_auto: pikAutoWrong.length,
      false_exists_for_new: pikFalseExisting,
      misses: pikMissExamples,
    },
  };
  writeFileSync(OUT, JSON.stringify(report, null, 2), "utf-8");

  console.log(`${old.length} oud tegen ${bc.length} BC in ${seconds.toFixed(0)}s`);
  console.log(`  precision exists     ${metrics.precision}`);
  console.log(`  foute auto-koppeling ${metrics.wrong_auto}`);
  console.log(`  recall               ${metrics.recall}`);
  console.log(`  naar review (doubt)  ${metrics.review_share}`);
  console.log(`  bakken               ${JSON.stringify(counts)}`);
  console.log(`  valstrikken          ${JSON.stringify(report.traps)}`);
  console.log("  gemist, top 5 groepen:");
  for (const [group, n] of Object.entries(report.misses.groepen).slice(0, 5)) console.log(`    ${String(n).padStart(5)}  ${group}`);
}

await main();
