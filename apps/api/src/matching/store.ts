// Where uploads live between requests. Routes work on an in-memory copy; every change is written through
// to Postgres, and the copies are read back when the server starts, so a restart loses nothing.

import { sources } from "@app/db";
import { eq } from "drizzle-orm";
import type { db as Db } from "../db";
import { readTable, type ReadOptions, type Table } from "./ingest";
import type { FieldSuggestion } from "./mapping";

export type Upload = {
  ownerId: string;
  projectId: string | null;
  side: "old" | "bc";
  filename: string;
  raw: Uint8Array;
  table: Table;
  createdAt: string;
  /** The encoding / delimiter a person picked when re-reading the file. */
  readOptions: ReadOptions | null;
  /** What a person decided per field: a column, or null for "this file has no such column". */
  decisions: Record<string, string | null>;
  /**
   * An old file mapped onto the Business Central fields, per column of the file: what a person decided
   * (a `fieldKey`, or null for "fills no field") and what the automatic mapping suggested.
   */
  mapping: FileMapping;
};

export type FileMapping = { fields: Record<string, string | null>; suggested: Record<string, FieldSuggestion> };

export type UploadStore = {
  insert: (id: string, upload: Upload) => Promise<void>;
  update: (id: string, change: Partial<Pick<Upload, "readOptions" | "decisions" | "mapping">>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  all: () => Promise<[string, Upload][]>;
};

/** For tests and for running without a database. */
export const memoryOnly: UploadStore = {
  insert: async () => {},
  update: async () => {},
  remove: async () => {},
  all: async () => [],
};

export const postgresStore = (db: typeof Db): UploadStore => ({
  async insert(id, up) {
    await db.insert(sources).values({
      id,
      ownerId: up.ownerId,
      projectId: up.projectId,
      side: up.side,
      filename: up.filename,
      raw: Buffer.from(up.raw),
      readOptions: up.readOptions,
      decisions: up.decisions,
      mapping: up.mapping,
      createdAt: new Date(up.createdAt),
    });
  },
  async update(id, change) {
    await db.update(sources).set(change).where(eq(sources.id, id));
  },
  async remove(id) {
    await db.delete(sources).where(eq(sources.id, id));
  },
  // shortcut: every file is parsed again at startup, load lazily when the files get big
  async all() {
    const rows = await db.select().from(sources);
    const loaded: [string, Upload][] = [];
    for (const row of rows) {
      try {
        const raw = new Uint8Array(row.raw);
        const table = await readTable(raw, row.readOptions ?? {});
        loaded.push([
          row.id,
          {
            ownerId: row.ownerId,
            projectId: row.projectId,
            side: row.side,
            filename: row.filename,
            raw,
            table,
            createdAt: row.createdAt.toISOString(),
            readOptions: row.readOptions,
            decisions: row.decisions,
            mapping: { fields: row.mapping.fields ?? {}, suggested: row.mapping.suggested ?? {} },
          },
        ]);
      } catch (error) {
        console.warn(`source ${row.id} (${row.filename}) could not be read again:`, error);
      }
    }
    return loaded;
  },
});
