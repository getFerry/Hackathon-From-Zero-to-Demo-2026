-- Embedding vectors are a disposable cache; previous providers used 768 dimensions.
DROP INDEX IF EXISTS "matching_article_embeddings_hnsw_idx";
DELETE FROM "matching_article_embeddings";
ALTER TABLE "matching_article_embeddings" ALTER COLUMN "embedding" SET DATA TYPE vector(1024);
CREATE INDEX "matching_article_embeddings_hnsw_idx" ON "matching_article_embeddings" USING hnsw ("embedding" vector_cosine_ops) WHERE "side" = 'bc';
