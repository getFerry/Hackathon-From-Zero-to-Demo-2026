import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fieldKey, isRunnable, mapThroughTargets, resolveMap, suggestFields, suggestMap } from "./mapping";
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

describe("suggestFields", () => {
  it("finds the best field over all target files, each field once", () => {
    const source = { ...tableOf(rows(6)), names: ["Artikelnr", "Omschrijving", "Barcode", "Eenheid"] };
    const items = { ...tableOf(rows(6)), names: ["No.", "Description", "GTIN", "Base Unit of Measure"] };
    const units = { ...tableOf([["ST", "Stuk"], ["KG", "Kilo"], ["L", "Liter"]]), names: ["Code", "Description"] };
    const map = suggestFields(source, [
      { id: "items", table: items },
      { id: "units", table: units },
    ]);
    assert.equal(map.Barcode?.field, fieldKey("items", "GTIN")); // same values
    assert.equal(map.Omschrijving?.field, fieldKey("items", "Description"));
    const fields = Object.values(map).map((s) => s.field);
    assert.equal(new Set(fields).size, fields.length);
  });

  it("lets meaning place a column whose name and values share nothing with the field", () => {
    const source = { ...tableOf(rows(6)), names: ["x", "Benaming", "y", "z"] };
    const items = { ...tableOf(rows(6).map(([nr]) => [nr!, "andere tekst"])), names: ["No.", "Description"] };
    const description = fieldKey("items", "Description");
    assert.equal(suggestFields(source, [{ id: "items", table: items }]).Benaming, undefined);
    const map = suggestFields(source, [{ id: "items", table: items }], (column, field) => (column === 1 && field === description ? 0.83 : 0));
    assert.deepEqual(map.Benaming, { field: description, score: 0.83 });
  });
});

describe("mapThroughTargets", () => {
  it("gives an old column the field of the BC column it was mapped onto, decided before suggested", () => {
    const targets = [{ id: "items", map: { number: "No.", description: "Description", ean: "GTIN" } }];
    const map = mapThroughTargets(
      {
        fields: { Nr: fieldKey("items", "No."), Barcode: null },
        suggested: {
          Omschr: { field: fieldKey("items", "Description"), score: 0.7 },
          Code: { field: fieldKey("items", "No."), score: 0.9 },
          Barcode: { field: fieldKey("items", "GTIN"), score: 0.9 },
          Kleur: { field: fieldKey("items", "Color"), score: 0.6 },
        },
      },
      targets,
    );
    assert.deepEqual(map, { number: "Nr", description: "Omschr" });
  });
});
