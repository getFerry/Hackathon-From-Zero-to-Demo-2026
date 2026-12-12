// Runs the matching on the KTG files (ERP-NL against ERP-BE) without the server and measures it against the
// answer key. Usage, from apps/api:  pnpm measure

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildArticles, type Article } from "../src/matching/article";
import { matchArticles } from "../src/matching/engine";
import { parseDelimited, readTable } from "../src/matching/ingest";
import { computeMetrics } from "../src/matching/metrics";
import { normalizeEan } from "../src/matching/normalize";
import { buildTruth, type Truth } from "../src/matching/truth";
import type { Item } from "../src/matching/types";

const ktg = (path: string) => fileURLToPath(new URL(`../../../data/ktg/${path}`, import.meta.url));
const OLD_FILE = ktg("bronnen/erp_nl/artikelen.txt");
const BC_FILE = ktg("bronnen/erp_be/artikelen.csv");
const OLD_MAP = { number: "Artikelcode", description: "Omschrijving", ean: "Barcode", unit: "Eenheid" };
const BC_MAP = { number: "ARTNR", description: "OMSCHR1", ean: "EAN", unit: "EENHEID" };
const OUT = fileURLToPath(new URL("last_metrics.json", import.meta.url));
const ARTICLE_ID = /^I\d{6}$/; // golden_id of an article

const load = async (path: string, map: Record<string, string>) =>
  buildArticles(await readTable(readFileSync(path)), map);
const top = (item: Item) => item.candidates[0]?.bc_no;

/** Article traps from the answer key. valstrikken_dedup.csv only holds customers and vendors. */
function trapReport(items: Item[], truth: Truth, old: Article[], bc: Article[]) {
  const rows = parseDelimited(readFileSync(ktg("antwoordsleutel/valstrikken_dedup.csv"), "utf-8"), ",").slice(1);
  const articleRows = rows.filter((r) => ARTICLE_ID.test(r[1] ?? "") || ARTICLE_ID.test(r[2] ?? "")).length;
  const bcByEan = new Map<string, Set<string>>();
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
  return {
    valstrikken_dedup_article_rows: articleRows,
    ean_collision_items: eanCollision.size,
    ean_collision_in_exists: inExists(eanCollision),
    unpaired_items: unpaired.size,
    unpaired_in_exists: inExists(unpaired),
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
  const [old, bc] = [await load(OLD_FILE, OLD_MAP), await load(BC_FILE, BC_MAP)];
  const start = performance.now();
  const items = await matchArticles(old, bc);
  const seconds = (performance.now() - start) / 1000;
  const truth = buildTruth(old.map((a) => a.number), bc.map((a) => a.number));
  if (!truth) throw new Error("De antwoordsleutel herkent deze bestanden niet.");
  const metrics = computeMetrics(items, truth, seconds);
  const counts = { exists: 0, doubt: 0, new: 0 };
  for (const i of items) counts[i.bucket]++;
  const report = {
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
