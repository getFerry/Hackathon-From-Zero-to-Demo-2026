// One old article against one BC article: score, reasons and vetoes.

import type { Article } from "./article";
import * as config from "./config";
import { isNumber, type Token } from "./text";

export type Comparison = {
  bc: Article;
  score: number;
  text: number;
  eanEqual: boolean;
  eanConflict: boolean;
  vendorArticleEqual: boolean;
  packEqual: boolean;
  packConflict: boolean;
  /** Evidence is incomplete: truncated text or an ambiguous brand. Without an EAN this never gets "exists". */
  unclear: boolean;
  reasons: string[];
  vetoes: string[];
};

const formOf = new WeakMap<Article, { form: string; bigrams: Map<string, number>; size: number }>();

/** Every word on 3 letters: comparable between "Vloerverwarming" and "Vlo.". Sorted, so word order does not matter. */
function prefixForm(a: Article): { form: string; bigrams: Map<string, number>; size: number } {
  let cached = formOf.get(a);
  if (!cached) {
    const form = [...new Set(a.tokens.map((t) => (isNumber(t.stem) ? t.stem : t.stem.slice(0, 3))))].sort().join(" ");
    const bigrams = new Map<string, number>();
    for (let i = 0; i < form.length - 1; i++) bigrams.set(form.slice(i, i + 2), (bigrams.get(form.slice(i, i + 2)) ?? 0) + 1);
    cached = { form, bigrams, size: Math.max(form.length - 1, 0) };
    formOf.set(a, cached);
  }
  return cached;
}

/** Dice coefficient on character bigrams of the prefix forms, 0 to 1. */
export function fuzzy(a: Article, b: Article): number {
  const x = prefixForm(a);
  const y = prefixForm(b);
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const [bigram, n] of x.bigrams) shared += Math.min(n, y.bigrams.get(bigram) ?? 0);
  return (2 * shared) / (x.size + y.size);
}

const matches = (stem: string, abbr: boolean, others: Token[]) =>
  others.some((o) => o.stem === stem || (abbr && o.stem.startsWith(stem)) || (o.abbr && stem.startsWith(o.stem)));

/** Share of the characters in `tokens` that has a counterpart in `others`. A truncated last word counts as an abbreviation. */
function coverage(tokens: Token[], others: Token[], openEnd: boolean): number {
  let total = 0;
  let hit = 0;
  tokens.forEach(({ stem, abbr }, i) => {
    const weight = stem.length + 1;
    total += weight;
    if (matches(stem, abbr || (openEnd && i === tokens.length - 1), others)) hit += weight;
  });
  return total ? hit / total : 0;
}

export function textScore(old: Article, bc: Article): number {
  const bcCoverage = coverage(bc.tokens, old.tokens, bc.truncated);
  // When BC is truncated, the tail of the old description is not in BC any more.
  const cov = bc.truncated ? bcCoverage : (bcCoverage + coverage(old.tokens, bc.tokens, false)) / 2;
  return config.TEXT_MIX.coverage * cov + config.TEXT_MIX.fuzzy * fuzzy(old, bc);
}

function numberVeto(old: Article, bc: Article): string[] {
  let bcNumbers = bc.numbers;
  if (bc.truncated && bc.tokens.length && isNumber(bc.tokens.at(-1)!.stem)) bcNumbers = bcNumbers.slice(0, -1); // may be cut in half
  const missingInOld = bcNumbers.filter((n) => !old.numbers.includes(n));
  const missingInBc = bc.truncated ? [] : old.numbers.filter((n) => !bc.numbers.includes(n));
  const diff = [...missingInOld, ...missingInBc];
  return diff.length ? [`Getal verschilt: ${diff.join(", ")}`] : [];
}

/** Words of `a` without a counterpart in `other`. Short words (type A against type AC) must be equal. */
function unmatchedWords(a: Article, other: Article): string[] {
  return a.tokens
    .filter(({ stem, abbr }, i) => /^[a-z]+$/.test(stem) && !matches(stem, abbr || (a.truncated && i === a.tokens.length - 1), other.tokens))
    .map((t) => t.stem);
}

function amountLabel(pack: Article["pack"]): string {
  const amount = pack.amount!;
  if (pack.unit === "ml" && amount >= 10 && amount % 10 === 0) return `${amount / 10} cl`;
  return `${amount} ${pack.unit}`;
}

function valueSimilarity(a: number, b: number): number {
  return Math.exp(-Math.abs(Math.log(a / b)) / Math.log(1.25));
}

function priceSimilarity(old: Article, bc: Article): number {
  const prices = [old.pricePerUnit!, bc.pricePerUnit!];
  const scales = old.priceUnitSpecified && bc.priceUnitSpecified ? [1] : [1, 100, 1000, 0.01, 0.001];
  return Math.max(...scales.map((scale) => valueSimilarity(prices[0], prices[1] * scale)));
}

const sorted = (set: Set<string>) => [...set].sort();

export function compare(old: Article, bc: Article): Comparison {
  const reasons: string[] = [];
  const vetoes: string[] = [];
  const components: Partial<Record<keyof typeof config.WEIGHTS, number>> = {};

  const eanEqual = Boolean(old.ean && bc.ean && old.ean === bc.ean);
  const eanConflict = Boolean(old.ean && bc.ean && old.ean !== bc.ean);
  if (old.ean && bc.ean) {
    components.ean = eanEqual ? 1 : 0;
    if (eanEqual) reasons.push("EAN gelijk");
  }

  const vendorArticleEqual = Boolean(old.vendorArticle && bc.vendorArticle && old.vendorArticle === bc.vendorArticle);
  if (vendorArticleEqual) reasons.push("Leveranciersartikelnummer gelijk");
  else if (eanEqual && old.vendorArticle && bc.vendorArticle) {
    vetoes.push("Leveranciersartikelnummer verschilt ondanks gelijke EAN");
  }

  let packEqual = false;
  let packConflict = false;
  const [op, bp] = [old.pack, bc.pack];
  if (op.amount !== null && bp.amount !== null) {
    packConflict = op.unit !== bp.unit || op.amount !== bp.amount || op.count !== bp.count;
    if (op.unit !== bp.unit || op.amount !== bp.amount) {
      vetoes.push(`Inhoud verschilt: ${amountLabel(op)} tegenover ${amountLabel(bp)}`);
    } else if (op.count !== bp.count) {
      vetoes.push(`Aantal verschilt: ${op.count} tegenover ${bp.count}`);
    } else {
      packEqual = true;
      reasons.push(`${op.count} x ${amountLabel(op)} gelijk`);
    }
    components.pack = packEqual ? 1 : 0;
  }
  if (old.packaging && bc.packaging && old.packaging !== bc.packaging) {
    vetoes.push(`Verpakking verschilt: ${old.packaging} tegenover ${bc.packaging}`);
  }

  const onlyOld = bc.truncated ? [] : [...old.variants].filter((v) => !bc.variants.has(v));
  const onlyBc = [...bc.variants].filter((v) => !old.variants.has(v));
  if (onlyOld.length || onlyBc.length) vetoes.push(`Variant verschilt: ${sorted(new Set([...onlyOld, ...onlyBc])).join(", ")}`);
  if (old.unit && bc.unit && old.unit !== bc.unit) vetoes.push(`Eenheid verschilt: ${old.unit} tegenover ${bc.unit}`);
  const brandsClash =
    old.brandStem && bc.brandStem && !(old.brandStem.startsWith(bc.brandStem) || bc.brandStem.startsWith(old.brandStem));
  if (brandsClash) vetoes.push(`Ander merk: ${old.brandStem} tegenover ${bc.brandStem}`);
  vetoes.push(...numberVeto(old, bc));
  const missing = bc.truncated ? [] : unmatchedWords(old, bc);
  if (missing.length) vetoes.push(`Woord ontbreekt in BC: ${missing.join(", ")}`);
  const extra = old.truncated ? [] : unmatchedWords(bc, old);
  if (extra.length) vetoes.push(`Extra woord in BC: ${extra.join(", ")}`);

  const text = textScore(old, bc);
  components.text = text;
  if (old.vendorArticle && bc.vendorArticle) components.vendorArticle = vendorArticleEqual ? 1 : 0;
  if (old.weightKg !== null && bc.weightKg !== null) {
    components.weight = valueSimilarity(old.weightKg, bc.weightKg);
    if (components.weight >= 0.9) reasons.push("Gewicht komt overeen");
  }
  if (old.pricePerUnit !== null && bc.pricePerUnit !== null) {
    components.price = priceSimilarity(old, bc);
    if (components.price >= 0.9) reasons.push("Prijs komt overeen");
  }
  if (old.embedding && bc.embedding && old.embedding.length === bc.embedding.length) {
    let cosine = 0;
    for (let i = 0; i < old.embedding.length; i++) cosine += old.embedding[i] * bc.embedding[i];
    components.embedding = Math.max(0, Math.min(1, cosine));
    if (components.embedding >= 0.9) reasons.push("Omschrijving semantisch vergelijkbaar");
  }
  if (text >= 0.9) reasons.push("Naam lijkt sterk");
  else if (text >= 0.7) reasons.push("Naam lijkt op elkaar");
  if (old.brandStem && bc.brandStem && !brandsClash) reasons.push("Zelfde merk");

  const names = Object.keys(components) as (keyof typeof config.WEIGHTS)[];
  const weight = names.reduce((sum, n) => sum + config.WEIGHTS[n], 0);
  let score = names.reduce((sum, n) => sum + config.WEIGHTS[n] * components[n]!, 0) / weight;
  if (vetoes.length) score = Math.min(score, config.VETO_CAP);
  return {
    bc,
    score: Math.round(score * 10000) / 10000,
    text,
    eanEqual,
    eanConflict,
    vendorArticleEqual,
    packEqual,
    packConflict,
    unclear: old.truncated || bc.truncated || old.brandAmbiguous || bc.brandAmbiguous,
    reasons,
    vetoes,
  };
}
