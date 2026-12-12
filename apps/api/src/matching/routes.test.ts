import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Hono } from "hono";
import { matchingRoutes } from "./routes";
import { ean13 } from "./test-helpers";

const colaZero = ean13("544900000100");
const fanta = ean13("544900000200");

const BC_CSV =
  "ARTNR;OMSCHR1;EAN;EENHEID\n" +
  `A0001;Coca cola zero blikje 6x33cl;${colaZero};ST\n` +
  `A0003;Fanta orange blikje 6x33cl;${fanta};ST\n` +
  "A0004;Sprite blikje 6x33cl;;ST\n";
const OLD_CSV =
  "Artikellijst - test\n\nNR;OMSCHR;BARCODE;EENH\n" +
  `P0131;Coca cola zero blik 33clx6;${colaZero};ST\n` +
  "P0132;Coca cola zero 25clx6;;ST\n" +
  "P0135;Spa blauw fles 6x50cl;;ST\n" +
  "Aantal records: 3;;;\n";
const COLUMN_MAP = {
  old: { number: "NR", description: "OMSCHR", ean: "BARCODE", unit: "EENH" },
  bc: { number: "ARTNR", description: "OMSCHR1", ean: "EAN", unit: "EENHEID" },
};

/** The routes as the server mounts them, with a stand-in for the session check. */
function setup() {
  const app = new Hono<{ Variables: { userId: string } }>();
  app.route("/api", matchingRoutes(async (c, next) => {
    const user = c.req.header("x-user");
    if (!user) return c.json({ message: "Not signed in" }, 401);
    c.set("userId", user);
    await next();
  }));
  const call = (path: string, init: RequestInit & { user?: string; json?: unknown } = {}) => {
    const headers = new Headers(init.headers);
    const user = init.user ?? "jonas"; // an empty user means: not signed in
    if (user) headers.set("x-user", user);
    if (init.json !== undefined) headers.set("content-type", "application/json");
    return app.request(`/api${path}`, { ...init, headers, body: init.json !== undefined ? JSON.stringify(init.json) : init.body });
  };
  const upload = async (side: "old" | "bc", csv: string, user?: string) => {
    const form = new FormData();
    form.set("file", new File([csv], `${side}.csv`));
    return call(`/upload?side=${side}`, { method: "POST", body: form, user });
  };
  const startRun = async () => {
    const old = (await (await upload("old", OLD_CSV)).json()) as { upload_id: string };
    const bc = (await (await upload("bc", BC_CSV)).json()) as { upload_id: string };
    const res = await call("/runs", { method: "POST", json: { old_upload_id: old.upload_id, bc_upload_id: bc.upload_id, column_map: COLUMN_MAP } });
    const { run_id } = (await res.json()) as { run_id: string };
    for (let i = 0; i < 100; i++) {
      const status = (await (await call(`/runs/${run_id}`)).json()) as { status: string };
      if (status.status !== "running") break;
      await new Promise((r) => setTimeout(r, 10));
    }
    return run_id;
  };
  return { call, upload, startRun };
}

describe("sources", () => {
  it("lists a project's files for their owner and removes them", async () => {
    const { call } = setup();
    const form = new FormData();
    form.set("file", new File([BC_CSV], "bc.csv"));
    const { upload_id } = (await (await call("/upload?side=bc&project=p1", { method: "POST", body: form })).json()) as { upload_id: string };
    const list = async (project: string, user?: string) =>
      (await (await call(`/sources?project=${project}`, { user })).json()) as { id: string; rows: number }[];
    assert.deepEqual((await list("p1")).map((s) => [s.id, s.rows]), [[upload_id, 3]]);
    assert.deepEqual(await list("p2"), []);
    assert.deepEqual(await list("p1", "other"), []);
    assert.equal((await call(`/uploads/${upload_id}`, { method: "DELETE", user: "other" })).status, 404);
    assert.equal((await call(`/uploads/${upload_id}`, { method: "DELETE" })).status, 204);
    assert.deepEqual(await list("p1"), []);
  });
});

describe("mapping decisions", () => {
  it("keeps a decision per field and undoes it", async () => {
    const { call, upload } = setup();
    const { upload_id } = (await (await upload("old", OLD_CSV)).json()) as { upload_id: string };
    const put = (json: unknown) => call(`/uploads/${upload_id}/mapping`, { method: "PUT", json });
    const body = async (res: Response) => (await res.json()) as { decisions: Record<string, string | null> };
    assert.deepEqual((await body(await put({ field: "ean", column: "BARCODE" }))).decisions, { ean: "BARCODE" });
    assert.deepEqual((await body(await put({ field: "unit", column: null }))).decisions, { ean: "BARCODE", unit: null });
    assert.deepEqual((await body(await put({ field: "ean", clear: true }))).decisions, { unit: null });
    assert.equal((await put({ field: "ean", column: "nope" })).status, 400);
    assert.equal((await put({ field: "colour", column: "NR" })).status, 400);
    const again = await body(await call(`/uploads/${upload_id}`));
    assert.deepEqual(again.decisions, { unit: null });
  });
});

describe("upload", () => {
  it("returns columns with a suggested field and a cleaning report", async () => {
    const { upload } = setup();
    const body = (await (await upload("old", OLD_CSV)).json()) as Record<string, any>;
    assert.equal(body.rows, 3);
    assert.equal(body.delimiter, ";");
    assert.deepEqual(body.columns.map((c: any) => c.name), ["NR", "OMSCHR", "BARCODE", "EENH"]);
    assert.equal(body.columns[2].suggested_field, "ean");
    assert.equal(body.report.title_rows, 1);
    assert.equal(body.report.total_rows, 1);
  });

  it("serves a preview and reparses with other settings", async () => {
    const { call, upload } = setup();
    const { upload_id } = (await (await upload("old", OLD_CSV)).json()) as { upload_id: string };
    const preview = (await (await call(`/uploads/${upload_id}/preview?limit=1`)).json()) as { rows: string[][] };
    assert.equal(preview.rows.length, 1);
    assert.equal(preview.rows[0][0], "P0131");
    const page = (await (await call(`/uploads/${upload_id}/preview?limit=1&offset=1`)).json()) as {
      rows: string[][];
      total: number;
    };
    assert.notEqual(page.rows[0][0], "P0131");
    assert.ok(page.total > 1);
    const columns = (await (await call(`/uploads/${upload_id}/columns`)).json()) as { profile: { row_count: number } }[];
    assert.equal(columns[0].profile.row_count, page.total);
    const again = (await (await call(`/uploads/${upload_id}/reparse`, { method: "POST", json: { encoding: "latin-1", delimiter: ";" } })).json()) as Record<string, any>;
    assert.equal(again.encoding, "latin-1");
    assert.equal(again.rows, 3);
  });

  it("rejects bad input", async () => {
    const { call, upload } = setup();
    assert.equal((await call("/upload?side=x", { method: "POST", body: new FormData() })).status, 400);
    assert.equal((await call("/upload?side=old", { method: "POST", body: new FormData() })).status, 400);
    assert.equal((await upload("old", "")).status, 422);
    assert.equal((await call("/uploads/nope/preview")).status, 404);
    const { upload_id } = (await (await upload("old", OLD_CSV)).json()) as { upload_id: string };
    assert.equal((await call(`/uploads/${upload_id}/reparse`, { method: "POST", json: { encoding: "bestaat-niet" } })).status, 422);
  });
});

describe("runs", () => {
  it("needs a signed-in user and keeps uploads and runs private", async () => {
    const { call, upload, startRun } = setup();
    assert.equal((await call("/runs/x", { user: "" })).status, 401);
    const { upload_id } = (await (await upload("old", OLD_CSV)).json()) as { upload_id: string };
    assert.equal((await call(`/uploads/${upload_id}/preview`, { user: "charles" })).status, 404);
    const run = await startRun();
    assert.equal((await call(`/runs/${run}`, { user: "charles" })).status, 404);
  });

  it("runs the matching and reports status, progress and counts", async () => {
    const { call, startRun } = setup();
    const run = await startRun();
    const status = (await (await call(`/runs/${run}`)).json()) as Record<string, any>;
    assert.equal(status.status, "done");
    assert.equal(status.progress, 1);
    assert.deepEqual(status.counts, { exists: 1, doubt: 1, new: 1 });
  });

  it("lists results per bucket with candidates, reasons and vetoes", async () => {
    const { call, startRun } = setup();
    const run = await startRun();
    const exists = (await (await call(`/runs/${run}/results?bucket=exists`)).json()) as Record<string, any>;
    assert.equal(exists.total, 1);
    assert.equal(exists.items[0].old_key, "P0131");
    assert.equal(exists.items[0].candidates[0].bc_no, "A0001");
    const doubt = (await (await call(`/runs/${run}/results?bucket=doubt`)).json()) as Record<string, any>;
    assert.ok(doubt.items[0].candidates[0].vetoes[0].startsWith("Inhoud verschilt"));
    const all = (await (await call(`/runs/${run}/results?limit=2&offset=1`)).json()) as Record<string, any>;
    assert.equal(all.total, 3);
    assert.equal(all.items.length, 2);
    assert.equal((await call(`/runs/${run}/results?bucket=nope`)).status, 422);
  });

  it("decides, undoes, bulk confirms and exports", async () => {
    const { call, startRun } = setup();
    const run = await startRun();
    const decide = (body: object) => call(`/runs/${run}/decide`, { method: "POST", json: body });
    const first = async () =>
      ((await (await call(`/runs/${run}/results?bucket=doubt`)).json()) as Record<string, any>).items[0];

    const bucketOf = async (bucket: string) =>
      ((await (await call(`/runs/${run}/results?bucket=${bucket}`)).json()) as Record<string, any>).items as Record<string, any>[];
    const counts = async () => ((await (await call(`/runs/${run}`)).json()) as Record<string, any>).counts;

    // A confirmed item moves to "exists", a new one to "new"; undo puts it back.
    assert.deepEqual(await (await decide({ old_key: "P0132", decision: "confirm" })).json(), { ok: true });
    assert.deepEqual(await counts(), { exists: 2, doubt: 0, new: 1 });
    const moved = (await bucketOf("exists")).find((i) => i.old_key === "P0132");
    assert.equal(moved?.decision, "confirm");
    assert.equal(moved?.decision_bc_no, moved?.candidates[0].bc_no);
    await decide({ old_key: "P0132", decision: "new" });
    assert.deepEqual(await counts(), { exists: 1, doubt: 0, new: 2 });
    assert.equal((await bucketOf("new")).find((i) => i.old_key === "P0132")?.decision, "new");
    await decide({ old_key: "P0132", decision: "undo" });
    assert.deepEqual(await counts(), { exists: 1, doubt: 1, new: 1 });
    assert.equal((await first()).decision, null);

    const bulk = (await (await call(`/runs/${run}/bulk`, { method: "POST", json: { bucket: "exists", min_score: 0.95 } })).json()) as { affected: number };
    assert.equal(bulk.affected, 1);

    const crosswalk = await call(`/runs/${run}/export?kind=crosswalk`);
    assert.match(crosswalk.headers.get("content-disposition") ?? "", /koppeltabel\.csv/);
    const lines = (await crosswalk.text()).trim().split("\r\n");
    assert.equal(lines[0], "oud_nummer;bc_nummer;score");
    assert.equal(lines.length, 2);
    assert.match(lines[1], /^P0131;A0001;/);

    await decide({ old_key: "P0132", decision: "reject" });
    const newItems = (await (await call(`/runs/${run}/export?kind=new_items`)).text()).trim().split("\r\n");
    assert.equal(newItems[0], "oud_nummer;omschrijving;ean;eenheid;oud_omschrijving;oud_eenheid");
    assert.deepEqual(newItems.slice(1).map((l) => l.split(";")[0]).sort(), ["P0132", "P0135"]);
  });

  it("answers the metrics with what is known", async () => {
    const { call, startRun } = setup();
    const run = await startRun();
    const metrics = (await (await call(`/runs/${run}/metrics`)).json()) as Record<string, any>;
    // These uploads are not in the KTG answer key: no precision or recall, but review share and time.
    assert.equal(metrics.precision, null);
    assert.equal(metrics.recall, null);
    assert.equal(metrics.wrong_auto, null);
    assert.equal(metrics.tokens, 0);
    assert.ok(Math.abs(metrics.review_share - 1 / 3) < 0.001);
    assert.equal(typeof metrics.seconds, "number");
  });

  it("rejects bad requests", async () => {
    const { call, upload, startRun } = setup();
    assert.equal((await call("/runs", { method: "POST", json: { old_upload_id: "x", bc_upload_id: "y" } })).status, 404);
    const old = (await (await upload("old", OLD_CSV)).json()) as { upload_id: string };
    const bc = (await (await upload("bc", BC_CSV)).json()) as { upload_id: string };
    const bad = await call("/runs", { method: "POST", json: { old_upload_id: old.upload_id, bc_upload_id: bc.upload_id, column_map: { old: {}, bc: {} } } });
    assert.equal(bad.status, 422);
    assert.match(((await bad.json()) as { message: string }).message, /number/);

    const run = await startRun();
    const decide = (body: object) => call(`/runs/${run}/decide`, { method: "POST", json: body });
    assert.equal((await decide({ old_key: "P0131", decision: "kapot" })).status, 422);
    assert.equal((await decide({ old_key: "XX", decision: "confirm" })).status, 404);
    assert.equal((await call(`/runs/${run}/export?kind=nope`)).status, 422);
    assert.equal((await call(`/runs/${run}/bulk`, { method: "POST", json: { bucket: "nope" } })).status, 422);
  });
});
