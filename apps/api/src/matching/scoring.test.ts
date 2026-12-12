import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compare } from "./scoring";
import { articlesOf, ean13 } from "./test-helpers";

const EAN = ean13("544900000099");

const pair = (oldDescription: string, bcDescription: string, oldEan = "", bcEan = "") => {
  const [old] = articlesOf(["P1", oldDescription, oldEan]);
  const [bc] = articlesOf(["A1", bcDescription, bcEan]);
  return compare(old, bc);
};

describe("veto rules", () => {
  it("never accepts 25 cl against 33 cl, even with an equal EAN", () => {
    const c = pair("Coca cola zero 25clx6", "Coca cola zero blikje 6x33cl", EAN, EAN);
    assert.ok(c.vetoes.some((v) => v.startsWith("Inhoud verschilt")), c.vetoes.join("|"));
    assert.ok(c.score <= 0.89);
  });

  it("vetoes a different count", () => {
    const c = pair("Cola 4x33cl", "Cola 6x33cl");
    assert.ok(c.vetoes.some((v) => v.startsWith("Aantal verschilt")));
  });

  it("vetoes light against regular", () => {
    const c = pair("Coca cola light blik 6x33cl", "Coca cola blik 6x33cl");
    assert.ok(c.vetoes.some((v) => v.startsWith("Variant verschilt") && v.includes("light")));
  });

  it("vetoes zero against regular cola in both directions", () => {
    assert.ok(pair("Coca cola zero 6x33cl", "Coca cola 6x33cl").vetoes.some((v) => v.includes("zero")));
    assert.ok(pair("Coca cola 6x33cl", "Coca cola zero 6x33cl").vetoes.some((v) => v.includes("zero")));
  });

  it("vetoes can against tray", () => {
    const c = pair("Cola blik 6x33cl", "Cola tray 6x33cl");
    assert.ok(c.vetoes.some((v) => v.startsWith("Verpakking verschilt")));
  });

  it("vetoes another number and a different type letter", () => {
    assert.ok(pair("Radiatorkraan 3/8 chroom", "Radiatorkraan 1/2 chroom").vetoes.some((v) => v.startsWith("Getal")));
    assert.ok(pair("Differentieelschakelaar 4P type A", "Differentieelschakelaar 4P type AC").vetoes.length > 0);
  });

  it("vetoes a different unit of measure", () => {
    const [old] = articlesOf(["P1", "Buis wit", "", "Meter"]);
    const [bc] = articlesOf(["A1", "Buis wit", "", "ST"]);
    assert.ok(compare(old, bc).vetoes.some((v) => v.startsWith("Eenheid verschilt")));
  });
});

describe("matching evidence", () => {
  it("gives 6x33cl and 33clx6 an equal pack and no veto", () => {
    const c = pair("Coca cola zero blikje 6x33cl", "Coca cola zero blik 33clx6", EAN, EAN);
    assert.deepEqual(c.vetoes, []);
    assert.equal(c.packEqual, true);
    assert.equal(c.eanEqual, true);
    assert.ok(c.score >= 0.95);
    assert.ok(c.reasons.includes("EAN gelijk"));
  });

  it("reads an abbreviated BC description as the same article", () => {
    const c = pair("Vloerverwarming verdeler 8 groepen messing", "Vlo. ver. 8 gro. mes.");
    assert.deepEqual(c.vetoes, []);
    assert.ok(c.text > 0.9, String(c.text));
  });

  it("scores an unrelated article low", () => {
    assert.ok(pair("Kogelkraan 3/4 FF", "Zonnepaneel 425Wp zilver").score < 0.45);
  });

  it("drops a missing component instead of counting it as zero", () => {
    const withoutEan = pair("Coca cola zero blik 6x33cl", "Coca cola zero blik 6x33cl");
    assert.ok(withoutEan.score > 0.95);
  });
});
