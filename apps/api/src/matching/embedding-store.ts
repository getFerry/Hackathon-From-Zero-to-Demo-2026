// Owner-scoped local embedding cache and pgvector nearest-neighbour lookup.

import { sql } from "drizzle-orm";
import type { Article } from "./article";
import * as config from "./config";
import { db } from "../db";
import { EMBEDDING_MODEL } from "./embeddings";

const CACHE_BATCH_SIZE = 500;
const QUERY_BATCH_SIZE = 64;

function parseVector(value: string): Float32Array {
  return Float32Array.from(JSON.parse(value) as number[]);
}

export async function loadCachedEmbeddings(ownerId: string, hashes: string[]): Promise<Map<string, Float32Array>> {
  const cached = new Map<string, Float32Array>();
  const unique = [...new Set(hashes)];
  for (let offset = 0; offset < unique.length; offset += CACHE_BATCH_SIZE) {
    const batch = unique.slice(offset, offset + CACHE_BATCH_SIZE);
    const hashList = sql.join(batch.map((hash) => sql`${hash}`), sql`, `);
    const result = await db.execute(sql`
      SELECT content_hash, embedding::text AS vector
      FROM matching_article_embeddings
      WHERE owner_id = ${ownerId} AND model = ${EMBEDDING_MODEL} AND content_hash IN (${hashList})
    `);
    for (const row of result.rows as { content_hash: string; vector: string }[]) {
      cached.set(row.content_hash, parseVector(row.vector));
    }
  }
  return cached;
}

export async function saveEmbeddings(
  ownerId: string,
  records: { hash: string; side: "old" | "bc"; vector: Float32Array }[],
): Promise<void> {
  if (!records.length) return;
  const payload = JSON.stringify(records.map(({ hash, side, vector }) => ({
    hash,
    side,
    vector: `[${Array.from(vector).join(",")}]`,
  })));
  await db.execute(sql`
    INSERT INTO matching_article_embeddings (owner_id, model, content_hash, side, embedding)
    SELECT ${ownerId}, ${EMBEDDING_MODEL}, row.hash, row.side, row.vector::vector
    FROM jsonb_to_recordset(${payload}::jsonb) AS row(hash text, side text, vector text)
    ON CONFLICT (owner_id, model, content_hash) DO NOTHING
  `);
}

/**
 * Batch old query vectors through pgvector's HNSW index, returning the closest BC content hashes.
 * The cache holds every BC vector this owner ever embedded, so the search is limited to `bcHashes`, the BC
 * articles of the current upload; otherwise an older upload would take places in the top-N.
 */
export async function nearestBcCandidates(ownerId: string, old: Article[], bcHashes: string[]): Promise<Map<string, string[]>> {
  const matches = new Map<string, string[]>();
  const current = [...new Set(bcHashes)];
  const [{ cached }] = (await db.execute(sql`
    SELECT count(*)::int AS cached FROM matching_article_embeddings
    WHERE owner_id = ${ownerId} AND model = ${EMBEDDING_MODEL} AND side = 'bc'
  `)).rows as { cached: number }[];
  // Only when the cache holds more than this upload does the search need to be limited to it (the filter costs time).
  // Content hashes are hex, so a comma-separated list is safe; Postgres turns the constant array into a hash lookup.
  const onlyCurrentUpload = cached > current.length ? sql`AND target.content_hash = ANY(string_to_array(${current.join(",")}, ','))` : sql``;
  const queries = old.filter((article) => article.embedding && article.embeddingHash);
  for (let offset = 0; offset < queries.length; offset += QUERY_BATCH_SIZE) {
    const batch = queries.slice(offset, offset + QUERY_BATCH_SIZE);
    const payload = JSON.stringify(batch.map((article) => ({
      key: article.key,
      vector: `[${Array.from(article.embedding!).join(",")}]`,
    })));
    const result = await db.execute(sql`
      WITH queries AS (
        SELECT query.key, query.vector::vector AS embedding
        FROM jsonb_to_recordset(${payload}::jsonb) AS query(key text, vector text)
      )
      SELECT queries.key, nearest.content_hash
      FROM queries
      CROSS JOIN LATERAL (
        SELECT target.content_hash
        FROM matching_article_embeddings AS target
        WHERE target.owner_id = ${ownerId}
          AND target.model = ${EMBEDDING_MODEL}
          AND target.side = 'bc'
          ${onlyCurrentUpload}
        ORDER BY target.embedding <=> queries.embedding
        LIMIT ${config.EMBEDDING_TOP_K}
      ) AS nearest
    `);
    for (const row of result.rows as { key: string; content_hash: string }[]) {
      const hashes = matches.get(row.key) ?? [];
      hashes.push(row.content_hash);
      matches.set(row.key, hashes);
    }
  }
  return matches;
}
