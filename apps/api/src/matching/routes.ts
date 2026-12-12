// The matching endpoints of docs/CONTRACT.md. Uploads and runs belong to the signed-in user: someone
// else's upload or run is a 404, like projects. Both live in memory (see run.ts).

import { Hono, type MiddlewareHandler } from "hono";
import { IngestError, readTable, suggestField, type Table } from "./ingest";
import { DECISIONS, Run, type DecisionInput } from "./run";
import { profileColumn } from "./profile";
import { memoryOnly, type Upload, type UploadStore } from "./store";
import type { Bucket } from "./types";

type Env = { Variables: { userId: string } };
const MAP_FIELDS: readonly string[] = ["number", "description", "ean", "unit", "weight", "category", "vendor"];

const BUCKETS: readonly string[] = ["exists", "doubt", "new"];
const isBucket = (value: unknown): value is Bucket => typeof value === "string" && BUCKETS.includes(value);
const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

function describe(id: string, up: Upload) {
  return {
    upload_id: id,
    filename: up.filename,
    encoding: up.table.encoding,
    delimiter: up.table.delimiter,
    rows: up.table.rows.length,
    columns: up.table.names.map((name, i) => ({
      name,
      samples: up.table.rows.slice(0, 3).map((r) => r[i]),
      suggested_field: suggestField(name),
    })),
    report: up.table.report,
    decisions: up.decisions,
  };
}

/** A file's rows that needed repair on the way in: short rows padded, rows with a stray delimiter. */
const toCheck = (table: Table) => Number(table.report.padded_rows ?? 0) + Number(table.report.overflow_rows ?? 0);

function source(id: string, up: Upload) {
  return {
    id,
    filename: up.filename,
    side: up.side,
    rows: up.table.rows.length,
    size_bytes: up.raw.byteLength,
    encoding: up.table.encoding,
    delimiter: up.table.delimiter,
    to_check: toCheck(up.table),
    created_at: up.createdAt,
  };
}

/** `guard` puts the user id in the context or answers 401; it is passed in so the routes stay testable. */
export function matchingRoutes(
  guard: MiddlewareHandler<Env>,
  store: UploadStore = memoryOnly,
  stored: Iterable<[string, Upload]> = [],
) {
  const routes = new Hono<Env>();
  const uploads = new Map<string, Upload>(stored);
  const runs = new Map<string, Run>();

  // Only our own paths: this router is mounted under /api next to the auth and project routes.
  for (const path of ["/upload", "/uploads/*", "/sources", "/runs", "/runs/*"]) routes.use(path, guard);

  const upload = (id: string, userId: string) => {
    const found = uploads.get(id);
    return found?.ownerId === userId ? found : undefined;
  };
  const run = (id: string, userId: string) => {
    const found = runs.get(id);
    return found?.ownerId === userId ? found : undefined;
  };

  routes.post("/upload", async (c) => {
    const side = c.req.query("side");
    if (side !== "old" && side !== "bc") return c.json({ message: "side moet 'old' of 'bc' zijn" }, 400);
    const file = (await c.req.parseBody().catch(() => ({}) as Record<string, unknown>))["file"];
    if (!(file instanceof File)) return c.json({ message: "bestand ontbreekt" }, 400);
    const raw = new Uint8Array(await file.arrayBuffer());
    try {
      const table = await readTable(raw);
      const id = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
      const entry: Upload = {
        ownerId: c.get("userId"),
        projectId: c.req.query("project") ?? null,
        side,
        filename: file.name,
        raw,
        table,
        createdAt: new Date().toISOString(),
        readOptions: null,
        decisions: {},
      };
      await store.insert(id, entry);
      uploads.set(id, entry);
      return c.json(describe(id, entry));
    } catch (error) {
      if (error instanceof IngestError) return c.json({ message: error.message }, 422);
      throw error;
    }
  });

  // A project's files, newest first; the project id is only a label, so someone else's id lists nothing.
  routes.get("/sources", (c) => {
    const project = c.req.query("project");
    const userId = c.get("userId");
    const mine = [...uploads].filter(([, up]) => up.ownerId === userId && up.projectId === project);
    return c.json(mine.map(([id, up]) => source(id, up)).reverse());
  });

  routes.get("/uploads/:id", (c) => {
    const id = c.req.param("id");
    const up = upload(id, c.get("userId"));
    return up ? c.json(describe(id, up)) : c.json({ message: "upload niet gevonden" }, 404);
  });

  // `{field, column}` decides a field (column null = absent), `{field, clear: true}` undoes the decision.
  routes.put("/uploads/:id/mapping", async (c) => {
    const id = c.req.param("id");
    const up = upload(id, c.get("userId"));
    if (!up) return c.json({ message: "upload niet gevonden" }, 404);
    const body = asRecord(await c.req.json().catch(() => null));
    const field = String(body.field ?? "");
    if (!MAP_FIELDS.includes(field)) return c.json({ message: "onbekend veld" }, 400);
    if (body.clear === true) delete up.decisions[field];
    else if (body.column === null) up.decisions[field] = null;
    else if (typeof body.column === "string" && up.table.names.includes(body.column)) up.decisions[field] = body.column;
    else return c.json({ message: "onbekende kolom" }, 400);
    await store.update(id, { decisions: up.decisions });
    return c.json(describe(id, up));
  });

  routes.delete("/uploads/:id", async (c) => {
    const id = c.req.param("id");
    if (!upload(id, c.get("userId"))) return c.json({ message: "upload niet gevonden" }, 404);
    await store.remove(id);
    uploads.delete(id);
    return c.body(null, 204);
  });

  routes.post("/uploads/:id/reparse", async (c) => {
    const id = c.req.param("id");
    const up = upload(id, c.get("userId"));
    if (!up) return c.json({ message: "upload niet gevonden" }, 404);
    const body = asRecord(await c.req.json().catch(() => null));
    const options = {
      encoding: typeof body.encoding === "string" ? body.encoding : null,
      delimiter: typeof body.delimiter === "string" ? body.delimiter : null,
      hasHeader: body.has_header !== false,
    };
    try {
      up.table = await readTable(up.raw, options);
      up.readOptions = options;
    } catch (error) {
      if (error instanceof IngestError) return c.json({ message: error.message }, 422);
      throw error;
    }
    await store.update(id, { readOptions: up.readOptions });
    return c.json(describe(id, up));
  });

  routes.get("/uploads/:id/preview", (c) => {
    const up = upload(c.req.param("id"), c.get("userId"));
    if (!up) return c.json({ message: "upload niet gevonden" }, 404);
    const limit = Math.max(1, Math.min(Number(c.req.query("limit") ?? 10) || 10, 100));
    const offset = Math.max(0, Number(c.req.query("offset") ?? 0) || 0);
    const { names, rows } = up.table;
    return c.json({ names, rows: rows.slice(offset, offset + limit), total: rows.length });
  });

  routes.get("/uploads/:id/columns", (c) => {
    const up = upload(c.req.param("id"), c.get("userId"));
    if (!up) return c.json({ message: "upload niet gevonden" }, 404);
    const { names, rows } = up.table;
    return c.json(names.map((name, i) => ({ name, index: i, profile: profileColumn(rows.map((r) => r[i] ?? "")) })));
  });

  routes.post("/runs", async (c) => {
    const userId = c.get("userId");
    const body = asRecord(await c.req.json().catch(() => null));
    const old = upload(String(body.old_upload_id ?? ""), userId);
    const bc = upload(String(body.bc_upload_id ?? ""), userId);
    if (!old || !bc) return c.json({ message: "upload niet gevonden" }, 404);
    const map = asRecord(body.column_map);
    try {
      const started = Run.start(userId, old.table, bc.table, {
        old: asRecord(map.old) as Record<string, string>,
        bc: asRecord(map.bc) as Record<string, string>,
      });
      const id = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
      runs.set(id, started);
      return c.json({ run_id: id });
    } catch (error) {
      if (error instanceof IngestError) return c.json({ message: error.message }, 422);
      throw error;
    }
  });

  routes.get("/runs/:id", (c) => {
    const found = run(c.req.param("id"), c.get("userId"));
    if (!found) return c.json({ message: "run niet gevonden" }, 404);
    const body = { status: found.status, progress: Math.round(found.progress * 1000) / 1000, counts: found.counts() };
    return c.json({ ...body, ...(found.error ? { error: found.error } : {}), ...(found.warnings.length ? { warnings: found.warnings } : {}) });
  });

  routes.get("/runs/:id/results", (c) => {
    const found = run(c.req.param("id"), c.get("userId"));
    if (!found) return c.json({ message: "run niet gevonden" }, 404);
    const bucket = c.req.query("bucket");
    if (bucket !== undefined && !isBucket(bucket)) return c.json({ message: "bucket moet exists, doubt of new zijn" }, 422);
    const offset = Math.max(0, Number(c.req.query("offset") ?? 0) || 0);
    const limit = Math.max(0, Math.min(Number(c.req.query("limit") ?? 50) || 50, 1000));
    const items = found.view(bucket);
    return c.json({ total: items.length, items: items.slice(offset, offset + limit) });
  });

  routes.post("/runs/:id/decide", async (c) => {
    const found = run(c.req.param("id"), c.get("userId"));
    if (!found) return c.json({ message: "run niet gevonden" }, 404);
    const body = asRecord(await c.req.json().catch(() => null));
    if (!DECISIONS.includes(body.decision as DecisionInput)) {
      return c.json({ message: "decision moet confirm, reject, new of undo zijn" }, 422);
    }
    const bcNo = typeof body.bc_no === "string" ? body.bc_no : null;
    if (!found.decide(String(body.old_key ?? ""), body.decision as DecisionInput, bcNo)) {
      return c.json({ message: "artikel niet gevonden" }, 404);
    }
    return c.json({ ok: true });
  });

  routes.post("/runs/:id/bulk", async (c) => {
    const found = run(c.req.param("id"), c.get("userId"));
    if (!found) return c.json({ message: "run niet gevonden" }, 404);
    const body = asRecord(await c.req.json().catch(() => null));
    const bucket = body.bucket ?? "exists";
    if (!isBucket(bucket)) return c.json({ message: "bucket moet exists, doubt of new zijn" }, 422);
    const minScore = Number(body.min_score ?? 1);
    if (Number.isNaN(minScore)) return c.json({ message: "min_score moet een getal zijn" }, 422);
    return c.json({ affected: found.bulkConfirm(bucket, minScore) });
  });

  routes.get("/runs/:id/export", async (c) => {
    const found = run(c.req.param("id"), c.get("userId"));
    if (!found) return c.json({ message: "run niet gevonden" }, 404);
    const kind = c.req.query("kind") ?? "crosswalk";
    if (kind !== "crosswalk" && kind !== "new_items") return c.json({ message: "kind moet crosswalk of new_items zijn" }, 422);
    const name = kind === "crosswalk" ? "koppeltabel.csv" : "nieuwe_artikelen.csv";
    return c.body(kind === "crosswalk" ? found.crosswalk() : await found.newItems(), 200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
    });
  });

  routes.get("/runs/:id/metrics", (c) => {
    const found = run(c.req.param("id"), c.get("userId"));
    if (!found) return c.json({ message: "run niet gevonden" }, 404);
    return c.json(found.metrics());
  });

  return routes;
}
