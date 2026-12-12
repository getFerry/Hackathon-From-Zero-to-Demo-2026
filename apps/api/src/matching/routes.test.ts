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

describe("run from several files", () => {
  it("merges the files of a side and refuses one that cannot be mapped", async () => {
    const { call, upload } = setup();
    const id = async (side: "old" | "bc", csv: string) =>
      ((await (await upload(side, csv)).json()) as { upload_id: string }).upload_id;
    const [old1, old2, unmapped, bc] = [await id("old", OLD_CSV), await id("old", OLD_CSV), await id("old", OLD_CSV), await id("bc", BC_CSV)];
    // an old file's columns reach the run through the BC columns a person mapped them onto
    for (const old of [old1, old2]) {
      for (const [column, target] of [["NR", "ARTNR"], ["OMSCHR", "OMSCHR1"]]) {
        await call(`/uploads/${old}/mapping`, { method: "PUT", json: { column, field: `${bc}:${target}` } });
      }
    }
    const start = (old_upload_ids: string[], bc_upload_ids: string[]) =>
      call("/runs", { method: "POST", json: { old_upload_ids, bc_upload_ids } });
    const ok = await start([old1, old2], [bc]);
    assert.equal(ok.status, 200);
    const { run_id } = (await ok.json()) as { run_id: string };
    for (let i = 0; i < 100; i++) {
      const status = (await (await call(`/runs/${run_id}`)).json()) as { status: string; counts: Record<string, number> };
      if (status.status !== "running") {
        assert.equal(Object.values(status.counts).reduce((a, b) => a + b, 0), 6); // 3 rows in each old file
        break;
      }
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.equal((await start([], [bc])).status, 422);
    assert.equal((await start([unmapped], [bc])).status, 422);
    assert.equal((await start(["nope"], [bc])).status, 404);
  });
});

describe("exports overview", () => {
  it("lists a project's newest run with its export files", async () => {
    const { call, upload } = setup();
    const old = (await (await upload("old", OLD_CSV)).json()) as { upload_id: string };
    const bc = (await (await upload("bc", BC_CSV)).json()) as { upload_id: string };
    const none = (await (await call("/exports?project=p1")).json()) as { run_id: string | null };
    assert.equal(none.run_id, null);
    const started = await call("/runs", {
      method: "POST",
      json: { old_upload_id: old.upload_id, bc_upload_id: bc.upload_id, column_map: COLUMN_MAP, project_id: "p1" },
    });
    const { run_id } = (await started.json()) as { run_id: string };
    for (let i = 0; i < 100; i++) {
      const status = (await (await call(`/runs/${run_id}`)).json()) as { status: string };
      if (status.status !== "running") break;
      await new Promise((r) => setTimeout(r, 10));
    }
    const body = (await (await call("/exports?project=p1")).json()) as { run_id: string; files: { kind: string; names: string[]; total: number }[] };
    assert.equal(body.run_id, run_id);
    assert.deepEqual(body.files.map((f) => f.kind), ["crosswalk", "new_items"]);
    assert.deepEqual(body.files[0]!.names, ["oud_nummer", "bc_nummer", "score"]);
    assert.equal(((await (await call("/exports?project=other")).json()) as { run_id: unknown }).run_id, null);
  });
});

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

describe("mapping onto Business Central fields", () => {
  it("suggests a BC field per column, keeps decisions and undoes them", async () => {
    const { call } = setup();
    const send = async (side: "old" | "bc", csv: string) => {
      const form = new FormData();
      form.set("file", new File([csv], `${side}.csv`));
      const res = await call(`/upload?side=${side}&project=p1`, { method: "POST", body: form });
      return ((await res.json()) as { upload_id: string }).upload_id;
    };
    const [old, bc] = [await send("old", OLD_CSV), await send("bc", BC_CSV)];
    type View = { targets: { id: string }[]; fields: Record<string, string | null>; suggested: Record<string, { field: string }> };
    const view = async (res: Response) => (await res.json()) as View;

    const before = await view(await call(`/uploads/${old}`));
    assert.deepEqual(before.targets.map((t) => t.id), [bc]);
    assert.deepEqual(before.suggested, {});

    const mapped = await view(await call(`/uploads/${old}/auto-map`, { method: "POST" }));
    assert.equal(mapped.suggested.OMSCHR?.field, `${bc}:OMSCHR1`);
    assert.equal(mapped.suggested.EENH?.field, `${bc}:EENHEID`);

    const put = (json: unknown) => call(`/uploads/${old}/mapping`, { method: "PUT", json });
    assert.deepEqual((await view(await put({ column: "NR", field: `${bc}:ARTNR` }))).fields, { NR: `${bc}:ARTNR` });
    assert.deepEqual((await view(await put({ column: "NR", field: null }))).fields, { NR: null });
    assert.deepEqual((await view(await put({ column: "NR", clear: true }))).fields, {});
    assert.equal((await put({ column: "NR", field: `${bc}:NOPE` })).status, 400);
    assert.equal((await put({ column: "nope", field: `${bc}:ARTNR` })).status, 400);
    assert.equal((await call(`/uploads/${bc}/auto-map`, { method: "POST" })).status, 400);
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

    assert.deepEqual(await (await decide({ old_key: "P0132", decision: "confirm" })).json(), { ok: true });
    assert.equal((await first()).decision, "confirm");
    assert.equal((await first()).decision_bc_no, (await first()).candidates[0].bc_no);
    await decide({ old_key: "P0132", decision: "undo" });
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
    assert.equal(newItems[0], "oud_nummer;omschrijving;ean;eenheid");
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
