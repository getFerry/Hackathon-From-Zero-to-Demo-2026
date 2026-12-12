CREATE TABLE "matching_article_embeddings" (
	"owner_id" text NOT NULL,
	"model" text NOT NULL,
	"content_hash" text NOT NULL,
	"side" text NOT NULL,
	"embedding" vector(768) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "matching_article_embeddings_owner_id_model_content_hash_pk" PRIMARY KEY("owner_id","model","content_hash")
);
--> statement-breakpoint
CREATE INDEX "matching_article_embeddings_owner_model_side_idx" ON "matching_article_embeddings" USING btree ("owner_id","model","side");--> statement-breakpoint
CREATE INDEX "matching_article_embeddings_hnsw_idx" ON "matching_article_embeddings" USING hnsw ("embedding" vector_cosine_ops) WHERE "side" = 'bc';
