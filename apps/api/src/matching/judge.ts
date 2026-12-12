// DeepSeek only advises on the deterministic doubt bucket; it never changes a score or bucket.

import type { Item, JudgeAdvice, JudgeRecommendation } from "./types";

const BATCH_SIZE = 10;
const ATTEMPTS = 2;
const RECOMMENDATIONS = new Set<JudgeRecommendation>(["match", "geen_match", "twijfel"]);

type AdviceRow = { ref: number; recommendation: JudgeRecommendation; bc_no: string | null; explanation: string };

function parseAdvice(content: string): AdviceRow[] {
  const parsed = JSON.parse(content) as { advice?: AdviceRow[] };
  if (!Array.isArray(parsed.advice)) throw new Error("DeepSeek gaf geen advieslijst terug.");
  return parsed.advice;
}

async function requestAdvice(items: Item[], offset: number): Promise<AdviceRow[]> {
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(60_000),
    headers: {
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
      temperature: 0,
      max_tokens: 4000,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "Vergelijk ERP-artikelen. Je bent alleen adviseur: regels en een mens beslissen. Een kandidaat met een veto mag nooit recommendation=match krijgen. Antwoord uitsluitend als JSON-object met advice:[{ref:number,recommendation:'match'|'geen_match'|'twijfel',bc_no:string|null,explanation:string}]. Houd explanation onder 20 woorden en gebruik daarin geen dubbele aanhalingstekens of regeleinden.",
        },
        {
          role: "user",
          content: JSON.stringify(items.map((item, index) => ({
            ref: offset + index,
            old: item.old.description,
            candidates: item.candidates.map((candidate) => ({
              bc_no: candidate.bc_no,
              description: candidate.description,
              vetoes: candidate.vetoes,
            })),
          }))),
        },
      ],
    }),
  });
  if (!response.ok) throw new Error(`DeepSeek API gaf HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`);
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new Error("DeepSeek API gaf geen tekst terug.");
  return parseAdvice(content);
}

// The model occasionally returns malformed JSON.
async function requestAdviceWithRetry(items: Item[], offset: number): Promise<AdviceRow[]> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await requestAdvice(items, offset);
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error;
    }
  }
}

/**
 * Attach optional advice to uncertain items. It does not update buckets, scores, or decisions.
 * A failing batch does not stop the others; the failures are reported once at the end, so the caller
 * can warn without losing the advice that did arrive.
 */
export async function addDeepSeekAdvice(items: Item[]): Promise<void> {
  if (!process.env.DEEPSEEK_API_KEY) return;
  const uncertain = items.filter((item) => item.bucket === "doubt" && item.candidates.length > 0);
  const locations = new Map(uncertain.map((item, index) => [index, item]));
  let failedBatches = 0;
  let firstError: unknown;
  for (let offset = 0; offset < uncertain.length; offset += BATCH_SIZE) {
    const batch = uncertain.slice(offset, offset + BATCH_SIZE);
    let advice: AdviceRow[];
    try {
      advice = await requestAdviceWithRetry(batch, offset);
    } catch (error) {
      failedBatches++;
      firstError ??= error;
      continue;
    }
    for (const row of advice) {
      const item = locations.get(row.ref);
      if (!item || !RECOMMENDATIONS.has(row.recommendation) || typeof row.explanation !== "string") continue;
      const candidate = item.candidates.find((entry) => entry.bc_no === row.bc_no);
      const blockedMatch = row.recommendation === "match" && (!candidate || candidate.vetoes.length > 0);
      const recommendation = blockedMatch ? "twijfel" : row.recommendation;
      const selectedNo = recommendation === "match" && candidate ? candidate.bc_no : null;
      const explanation = row.explanation.slice(0, 500);
      const judgeAdvice: JudgeAdvice = { recommendation, bc_no: selectedNo, explanation };
      item.judge_advice = judgeAdvice;
    }
  }
  if (failedBatches) {
    const batches = Math.ceil(uncertain.length / BATCH_SIZE);
    throw new Error(`${failedBatches} van ${batches} adviesbatches mislukt: ${firstError instanceof Error ? firstError.message : firstError}`);
  }
}
