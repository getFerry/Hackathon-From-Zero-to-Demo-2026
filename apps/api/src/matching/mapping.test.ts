import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isRunnable, resolveMap, suggestMap } from "./mapping";
import { ean13, tableOf } from "./test-helpers";

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => [`P${1000 + i}`, `Frisdrank blik nummer ${i} 33cl`, ean13(`54490000${String(1000 + i).padStart(4, "0")}`), "ST"]);

describe("suggestMap", () => {
  it("finds the columns by their values when the names say nothing", () => {
    const table = { ...tableOf(rows(6)), names: ["kol1", "kol2", "kol3", "kol4"] };
    assert.deepEqual(suggestMap(table), { ean: "kol3", number: "kol1", description: "kol2", unit: "kol4" });
  });

  it("lets a name win over the values, and leaves small tables alone", () => {
    const named = { ...tableOf(rows(6)), names: ["a", "Omschrijving", "b", "c"] };
    assert.equal(suggestMap(named).description, "Omschrijving");
    assert.deepEqual(suggestMap({ ...tableOf(rows(2)), names: ["x", "y", "z", "w"] }), {});
  });

  it("is what a run uses until a person decides otherwise", () => {
    const table = { ...tableOf(rows(6)), names: ["kol1", "kol2", "kol3", "kol4"] };
    assert.equal(isRunnable(resolveMap({ table, decisions: {} })), true);
    assert.equal(resolveMap({ table, decisions: { number: "kol2" } }).number, "kol2");
    assert.equal(resolveMap({ table, decisions: { ean: null } }).ean, undefined);
  });
});
