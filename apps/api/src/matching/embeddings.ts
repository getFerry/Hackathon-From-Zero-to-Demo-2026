// Perplexity embeddings; PostgreSQL/pgvector caches vectors and retrieves BC candidates.

import { createHash } from "node:crypto";
import type { Article } from "./article";

export const EMBEDDING_MODEL = "pplx-embed-v2-context-0.6b";
const EMBEDDING_DIMENSIONS = 1024;
const API_BATCH_SIZE = 500;
const MIN_API_INTERVAL_MS = 750;
const EMBEDDING_ENDPOINT = "https://api.perplexity.ai/v1/embeddings";
let lastApiRequestAt = 0;

type Side = "old" | "bc";
type EmbeddingRecord = { article: Article; side: Side; hash: string; text: string };
type PerplexityBatchResponse = { data?: { index?: number; embedding?: string }[] };

function embeddingText(article: Article, side: Side): string {
  const pack = article.pack.amount === null ? null : `${article.pack.count} x ${article.pack.amount} ${article.pack.unit}`;
  const cleanDescription = article.tokens.map((token) => token.stem).join(" ");
  const weight = article.weightKg === null ? null : `gewicht ${article.weightKg.toFixed(3)} kg`;
  const details = [cleanDescription, pack, article.packaging, article.unit, weight, ...article.variants]
    .filter((value): value is string => Boolean(value))
    .join(" | ");

  return `merk ${article.brand ?? "onbekend"} | ${details}`;
}

function recordsFor(old: Article[], bc: Article[]): EmbeddingRecord[] {
  return [...old.map((article) => [article, "old"] as const), ...bc.map((article) => [article, "bc"] as const)].map(([article, side]) => {
    const text = embeddingText(article, side);
    return { article, side, text, hash: createHash("sha256").update(`${side}\0${text}`).digest("hex") };
  });
}

function decodeEmbedding(value: string): Float32Array {
  const bytes = Buffer.from(value, "base64");
  if (bytes.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`Perplexity gaf ${bytes.length} vectorwaarden terug; verwacht ${EMBEDDING_DIMENSIONS}.`);
  }
  const quantized = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let norm = 0;
  for (const component of quantized) norm += component * component;
  norm = Math.sqrt(norm);
  if (!norm) throw new Error("Perplexity gaf een lege embeddingvector terug.");
  return Float32Array.from(quantized, (component) => component / norm);
}

async function embedBatch(side: Side, texts: string[]): Promise<Float32Array[]> {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (!apiKey) throw new Error("PERPLEXITY_API_KEY ontbreekt; zet de Perplexity API-sleutel in .env.");

  const body = JSON.stringify({
    model: EMBEDDING_MODEL,
    input_type: side === "old" ? "query" : "document",
    input: texts,
    dimensions: EMBEDDING_DIMENSIONS,
    encoding_format: "base64_int8",
  });

  for (let attempt = 0; attempt < 6; attempt++) {
    const delayUntilNext = lastApiRequestAt + MIN_API_INTERVAL_MS - Date.now();
    if (delayUntilNext > 0) await new Promise((resolve) => setTimeout(resolve, delayUntilNext));
    lastApiRequestAt = Date.now();

    let response: Response;
    try {
      response = await fetch(EMBEDDING_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body,
        signal: AbortSignal.timeout(60_000),
      });
    } catch (error) {
      if (attempt === 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, Math.min(1000 * 2 ** attempt, 30_000)));
      continue;
    }
    if (response.ok) {
      const payload = (await response.json()) as PerplexityBatchResponse;
      if (!payload.data || payload.data.length !== texts.length) {
        throw new Error("Perplexity gaf een onverwacht aantal embeddingvectoren terug.");
      }
      const ordered = [...payload.data].sort((a, b) => (a.index ?? -1) - (b.index ?? -1));
      return ordered.map((embedding) => {
        if (typeof embedding.embedding !== "string") throw new Error("Perplexity gaf geen base64 embedding terug.");
        return decodeEmbedding(embedding.embedding);
      });
    }

    const message = (await response.text()).slice(0, 500);
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 5) {
      throw new Error(`Perplexity Embeddings API gaf HTTP ${response.status}: ${message}`);
    }
    const retryAfter = Number(response.headers.get("retry-after"));
    const delay = Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter * 1000
      : response.status === 429 ? 60_000 : 1000 * 2 ** attempt;
    await new Promise((resolve) => setTimeout(resolve, Math.min(delay, 60_000)));
  }
  throw new Error("Perplexity Embeddings API kon na meerdere pogingen geen embeddings leveren.");
}

/** Cosine similarity of every source text with every target text (the vectors are unit length). */
export async function textSimilarity(sources: string[], targets: string[]): Promise<number[][]> {
  const embed = async (side: Side, texts: string[]) => {
    const vectors: Float32Array[] = [];
    for (let i = 0; i < texts.length; i += API_BATCH_SIZE) vectors.push(...(await embedBatch(side, texts.slice(i, i + API_BATCH_SIZE))));
    return vectors;
  };
  const [from, to] = [await embed("old", sources), await embed("bc", targets)];
  return from.map((a) => to.map((b) => a.reduce((sum, x, i) => sum + x * b[i]!, 0)));
}

/** Fill article vectors, reusing this user's pgvector cache and returning HNSW matches per old article. */
export async function prepareEmbeddings(
  old: Article[],
  bc: Article[],
  ownerId?: string,
  onProgress?: (fraction: number) => void,
): Promise<Map<string, string[]>> {
  const records = recordsFor(old, bc);
  const unique = [...new Map(records.map((record) => [record.hash, record])).values()];
  const vectors = new Map<string, Float32Array>();
  let store: typeof import("./embedding-store") | undefined;
  if (ownerId) {
    store = await import("./embedding-store");
    for (const [hash, vector] of await store.loadCachedEmbeddings(ownerId, unique.map((record) => record.hash))) {
      vectors.set(hash, vector);
    }
  }

  const missing = unique.filter((record) => !vectors.has(record.hash));
  let offset = 0;
  while (offset < missing.length) {
    const side = missing[offset].side;
    let sideEnd = offset;
    while (sideEnd < missing.length && missing[sideEnd].side === side) sideEnd++;
    const sideRecords = missing.slice(offset, sideEnd);
    for (let sideOffset = 0; sideOffset < sideRecords.length; sideOffset += API_BATCH_SIZE) {
      const batch = sideRecords.slice(sideOffset, sideOffset + API_BATCH_SIZE);
      const encoded = await embedBatch(side, batch.map((record) => record.text));
      batch.forEach((record, index) => vectors.set(record.hash, encoded[index]));
      if (ownerId && store) {
        await store.saveEmbeddings(ownerId, batch.map((record, index) => ({
          hash: record.hash,
          side: record.side,
          vector: encoded[index],
        })));
      }
      onProgress?.(missing.length ? vectors.size / unique.length : 1);
    }
    offset = sideEnd;
  }
  if (!missing.length) onProgress?.(1);

  for (const record of records) {
    record.article.embeddingHash = record.hash;
    record.article.embedding = vectors.get(record.hash) ?? null;
  }
  return ownerId && store ? store.nearestBcCandidates(ownerId, old, bc.flatMap((a) => (a.embeddingHash ? [a.embeddingHash] : []))) : new Map();
}
