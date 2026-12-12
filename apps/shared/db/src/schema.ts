import { index, pgTable, text, timestamp, uuid, vector } from "drizzle-orm/pg-core";

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    storageKey: text("storage_key").notNull(),
    embedding: vector("embedding", { dimensions: 1536 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("documents_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops"))],
);
