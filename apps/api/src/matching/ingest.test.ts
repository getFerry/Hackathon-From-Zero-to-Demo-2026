import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { IngestError, readTable, suggestField } from "./ingest";

const utf16le = (text: string) => Buffer.from(text, "utf-16le");
const cp1252 = (text: string) => Buffer.from(text, "latin1"); // the test texts only use characters latin1 and cp1252 share
const utf8 = (text: string) => Buffer.from(text, "utf-8");

describe("readTable", () => {
  it("reads UTF-16 with tabs and cp1252 with semicolons, and keeps leading zeros", async () => {
    let t = await readTable(utf16le("Artikelnr\tOmschrijving\n1\tCafé\n"));
    assert.equal(t.encoding, "utf-16-le");
    assert.deepEqual(t.rows, [["1", "Café"]]);
    t = await readTable(cp1252("Artikelnr;Omschrijving\n007;Café\n"));
    assert.equal(t.delimiter, ";");
    assert.deepEqual(t.rows, [["007", "Café"]]);
  });

  it("skips a title row", async () => {
    const t = await readTable(cp1252("Artikellijst - KTG - 24/10/2026\n\nARTNR;OMSCHR1;EAN\n000001;Buis;4048188857531\n"));
    assert.deepEqual(t.names, ["ARTNR", "OMSCHR1", "EAN"]);
    assert.equal(t.rows[0][0], "000001");
  });

  it("skips a footer row", async () => {
    const t = await readTable(cp1252("A;B;C\n1;x;y\n2;z;w\nAantal records: 2;;\n"));
    assert.equal(t.rows.length, 2);
    assert.equal(t.report.total_rows, 1);
  });

  it("reads a print list with a ruler and page lines", async () => {
    const text =
      "Artikellijst  Pagina 1\n\n" +
      "NR     OMSCHRIJVING     EENH\n" +
      "------ ---------------- ----\n" +
      "000107 Buis 22mm        ST\n" +
      "000108 Bocht 22mm       ST\n" +
      "Pagina 2\n" +
      "NR     OMSCHRIJVING     EENH\n" +
      "------ ---------------- ----\n" +
      "000109 Kraan            ST\n";
    const t = await readTable(cp1252(text));
    assert.equal(t.delimiter, "fixed");
    assert.deepEqual(t.names, ["NR", "OMSCHRIJVING", "EENH"]);
    assert.deepEqual(t.rows.map((r) => r[0]), ["000107", "000108", "000109"]);
  });

  it("handles a repeated header after a page break and ragged rows", async () => {
    const t = await readTable(utf8("A;B;C\n1;x;y\nA;B;C\n2;z\n3;a;b;;\n4;c;d;extra\n"));
    assert.equal(t.report.repeated_headers, 1);
    assert.equal(t.report.padded_rows, 1);
    assert.deepEqual(t.rows[1], ["2", "z", ""]);
    assert.deepEqual(t.rows[2], ["3", "a", "b"]);
    assert.equal(t.report.overflow_rows, 1);
    assert.equal(t.rows[3][2], "d extra");
  });

  it("reads a quoted newline and old Mac line endings", async () => {
    const t = await readTable(utf8('A;B\r1;"regel 1\nregel 2"\r2;x\r'));
    assert.deepEqual(t.rows, [["1", "regel 1\nregel 2"], ["2", "x"]]);
  });

  it("repairs double-encoded UTF-8", async () => {
    // "Café" as UTF-8 bytes, read as cp1252 and written as UTF-8 again.
    const double = Buffer.from(utf8("A;B\n1;Café\n").toString("latin1"), "utf-8");
    const t = await readTable(double);
    assert.equal(t.rows[0][1], "Café");
    assert.equal(t.report.mojibake_fixed, true);
  });

  it("honours an explicit encoding and rejects an unknown one", async () => {
    const t = await readTable(cp1252("A;B\n1;Café\n"), { encoding: "latin-1", delimiter: ";" });
    assert.equal(t.encoding, "latin-1");
    assert.deepEqual(t.rows, [["1", "Café"]]);
    await assert.rejects(readTable(cp1252("A;B\n1;x\n"), { encoding: "bestaat-niet" }), IngestError);
  });

  it("rejects an empty file and a file without rows", async () => {
    await assert.rejects(readTable(Buffer.alloc(0)), IngestError);
    await assert.rejects(readTable(utf8("\n\n;;\n")), IngestError);
  });

  it("reads the KTG files", async () => {
    const base = fileURLToPath(new URL("../../../../data/ktg/bronnen/", import.meta.url));
    for (const [rel, encoding] of [["erp_be/artikelen.csv", "cp1252"], ["erp_nl/artikelen.txt", "utf-16"]]) {
      if (!existsSync(base + rel)) continue;
      const t = await readTable(readFileSync(base + rel));
      assert.ok(t.rows.length > 1000 && t.names.length > 3, rel);
      assert.ok(t.encoding.startsWith(encoding), `${rel}: ${t.encoding}`);
    }
  });
});

describe("suggestField", () => {
  it("recognises column names", () => {
    assert.equal(suggestField("Artikelnr"), "number");
    assert.equal(suggestField("EAN-code"), "ean");
    assert.equal(suggestField("Omschrijving"), "description");
    assert.equal(suggestField("Iets anders"), null);
  });
});
