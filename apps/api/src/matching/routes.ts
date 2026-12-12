// The matching endpoints of docs/CONTRACT.md. Uploads and runs belong to the signed-in user: someone
// else's upload or run is a 404, like projects. Both live in memory (see run.ts).

import { Hono, type MiddlewareHandler } from "hono";
import { IngestError, readTable, type Table } from "./ingest";
import { DECISIONS, Run, type DecisionInput } from "./run";
import { textSimilarity } from "./embeddings";
import {
  columnText,
  fieldKey,
  isRunnable,
  mapThroughTargets,
  mergeTables,
  resolveMap,
  suggestFields,
  suggestMap,
  MAP_FIELDS,
  type TargetTable,
} from "./mapping";
import { memoryOnly, type Upload, type UploadStore } from "./store";
import type { Bucket } from "./types";

type Env = { Variables: { userId: string } };
type ExportKind = "crosswalk" | "new_items";
const EXPORT_FILES: Record<ExportKind, { filename: string }> = {
  crosswalk: { filename: "koppeltabel.csv" },
  new_items: { filename: "nieuwe_artikelen.csv" },
};


const BUCKETS: readonly string[] = ["exists", "doubt", "new"];
const isBucket = (value: unknown): value is Bucket => typeof value === "string" && BUCKETS.includes(value);
const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

function describe(id: string, up: Upload) {
  const suggested = suggestMap(up.table);
  const fieldOf = (name: string) => MAP_FIELDS.find((field) => suggested[field] === name) ?? null;
  return {
    upload_id: id,
    filename: up.filename,
    encoding: up.table.encoding,
    delimiter: up.table.delimiter,
    rows: up.table.rows.length,
    columns: up.table.names.map((name, i) => ({
      name,
      samples: up.table.rows.slice(0, 3).map((r) => r[i]),
      suggested_field: fieldOf(name),
    })),
    report: up.table.report,
    decisions: up.decisions,
  };
}

/**
 * How alike a source column and a Business Central field are in meaning, from embeddings. Without them
 * (switched off, no key, service down) every pair scores 0 and the suggestions use names and values only.
 */
async function semanticScores(source: Table, targets: TargetTable[]) {
  if (process.env.MATCHING_EMBEDDINGS_ENABLED !== "1" || !process.env.PERPLEXITY_API_KEY) return undefined;
  const fields = targets.flatMap(({ id, table }) => table.names.map((name, j) => ({ key: fieldKey(id, name), text: columnText(table, j) })));
  try {
    const similarity = await textSimilarity(source.names.map((_, j) => columnText(source, j)), fields.map((f) => f.text));
    const at = new Map(fields.map((f, i) => [f.key, i]));
    return (column: number, field: string) => similarity[column]?.[at.get(field) ?? -1] ?? 0;
  } catch (error) {
    console.warn("Embeddings voor de kolomkoppeling overgeslagen:", error instanceof Error ? error.message : error);
    return undefined;
  }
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
    /** Columns of an old file a person has decided: approved with a field, or marked as filling none. */
    decided: up.table.names.filter((name) => name in up.mapping.fields).length,
    suggested: Object.keys(up.mapping.suggested).length,
    fields_total: up.side === "old" ? up.table.names.length : 0,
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
  const runProjects = new Map<string, string>();

  // Only our own paths: this router is mounted under /api next to the auth and project routes.
  for (const path of ["/upload", "/uploads/*", "/sources", "/exports", "/runs", "/runs/*"]) routes.use(path, guard);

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
        mapping: { fields: {}, suggested: {} },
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

  /** The Business Central files an old file is mapped onto: every BC file of its project. */
  const targetsOf = (id: string, up: Upload) =>
    up.side !== "old"
      ? []
      : [...uploads].filter(
          ([tid, t]) => tid !== id && t.side === "bc" && t.ownerId === up.ownerId && t.projectId === up.projectId,
        );

  const mappingView = (id: string, up: Upload) => ({
    ...describe(id, up),
    targets: targetsOf(id, up).map(([tid, t]) => ({
      id: tid,
      filename: t.filename,
      columns: t.table.names.map((name, i) => ({ name, samples: t.table.rows.slice(0, 3).map((r) => r[i] ?? "") })),
    })),
    fields: up.mapping.fields,
    suggested: up.mapping.suggested,
  });

  routes.get("/uploads/:id", (c) => {
    const id = c.req.param("id");
    const up = upload(id, c.get("userId"));
    return up ? c.json(mappingView(id, up)) : c.json({ message: "upload niet gevonden" }, 404);
  });

  // `{column, field}` decides a column of the file (field null = fills no field), `{column, clear: true}` undoes it.
  routes.put("/uploads/:id/mapping", async (c) => {
    const id = c.req.param("id");
    const up = upload(id, c.get("userId"));
    if (!up) return c.json({ message: "upload niet gevonden" }, 404);
    const body = asRecord(await c.req.json().catch(() => null));
    const column = String(body.column ?? "");
    if (!up.table.names.includes(column)) return c.json({ message: "onbekende kolom" }, 400);
    const fields = new Set(targetsOf(id, up).flatMap(([tid, t]) => t.table.names.map((name) => fieldKey(tid, name))));
    if (body.clear === true) delete up.mapping.fields[column];
    else if (body.field === null) up.mapping.fields[column] = null;
    else if (typeof body.field === "string" && fields.has(body.field)) up.mapping.fields[column] = body.field;
    else return c.json({ message: "onbekend veld" }, 400);
    await store.update(id, { mapping: up.mapping });
    return c.json(mappingView(id, up));
  });

  // The automatic mapping: suggest a Business Central field for every column; a person approves them.
  routes.post("/uploads/:id/auto-map", async (c) => {
    const id = c.req.param("id");
    const up = upload(id, c.get("userId"));
    if (!up) return c.json({ message: "upload niet gevonden" }, 404);
    if (up.side !== "old") return c.json({ message: "alleen een bestand uit het oude ERP wordt gemapt" }, 400);
    const targets = targetsOf(id, up).map(([tid, t]) => ({ id: tid, table: t.table }));
    up.mapping.suggested = suggestFields(up.table, targets, await semanticScores(up.table, targets));
    await store.update(id, { mapping: up.mapping });
    return c.json(mappingView(id, up));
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
    return c.json({ names: up.table.names, rows: up.table.rows.slice(0, limit) });
  });

  routes.post("/runs", async (c) => {
    const userId = c.get("userId");
    const body = asRecord(await c.req.json().catch(() => null));
    if (Array.isArray(body.old_upload_ids) && Array.isArray(body.bc_upload_ids)) {
      // files named by id: a BC file's columns by their names, an old file's through the BC columns it was mapped onto
      const side = (ids: unknown[]) => ids.map((id) => [String(id), upload(String(id), userId)] as const);
      const [olds, bcs] = [side(body.old_upload_ids), side(body.bc_upload_ids)];
      if ([...olds, ...bcs].some(([, up]) => !up)) return c.json({ message: "upload niet gevonden" }, 404);
      const articleFiles = bcs.map(([id, up]) => ({ id, table: up!.table, map: resolveMap(up!) })).filter((bc) => isRunnable(bc.map));
      // An old file goes against the BC files its number and description were mapped onto (customers onto
      // customers, not onto items); without a mapping yet, the suggestions decide, as they do for a BC file.
      const partners = new Set<(typeof articleFiles)[number]>();
      const oldParts = olds.flatMap(([, up]) => {
        const { fields, suggested } = up!.mapping;
        const mapping = Object.keys(fields).length || Object.keys(suggested).length ? up!.mapping : { fields, suggested: suggestFields(up!.table, articleFiles) };
        const own = articleFiles.filter((bc) => isRunnable(mapThroughTargets(mapping, [bc])));
        own.forEach((bc) => partners.add(bc));
        return own.length ? [{ table: up!.table, map: mapThroughTargets(mapping, own) }] : [];
      });
      const parts = [oldParts, [...partners]];
      if (oldParts.length === 0)
        return c.json({ message: "koppel het artikelnummer en de omschrijving aan de kolommen van een Business Central-artikelbestand" }, 422);
      const [oldSide, bcSide] = parts.map((items) => mergeTables(items)) as [ReturnType<typeof mergeTables>, ReturnType<typeof mergeTables>];
      const started = Run.start(userId, oldSide.table, bcSide.table, { old: oldSide.map, bc: bcSide.map });
      const id = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
      runs.set(id, started);
      if (typeof body.project_id === "string") runProjects.set(id, body.project_id);
      return c.json({ run_id: id });
    }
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
      if (typeof body.project_id === "string") runProjects.set(id, body.project_id);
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

  // The export files of a project's newest run, each with its first rows: the Export page's overview.
  routes.get("/exports", (c) => {
    const project = c.req.query("project");
    const userId = c.get("userId");
    const [runId, found] = [...runs].reverse().find(([id, r]) => r.ownerId === userId && runProjects.get(id) === project) ?? [];
    if (!runId || !found) return c.json({ run_id: null, status: null, files: [] });
    const files = found.status !== "done" ? [] : (Object.keys(EXPORT_FILES) as ExportKind[]).map((kind) => {
      const [names = [], ...rows] = found.exportRows(kind);
      return { kind, filename: EXPORT_FILES[kind].filename, names, total: rows.length, rows: rows.slice(0, 5) };
    });
    return c.json({ run_id: runId, status: found.status, files });
  });

  routes.get("/runs/:id/export", (c) => {
    const found = run(c.req.param("id"), c.get("userId"));
    if (!found) return c.json({ message: "run niet gevonden" }, 404);
    const kind = c.req.query("kind") ?? "crosswalk";
    if (kind !== "crosswalk" && kind !== "new_items") return c.json({ message: "kind moet crosswalk of new_items zijn" }, 422);
    const name = EXPORT_FILES[kind].filename;
    return c.body(found.export(kind), 200, {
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
