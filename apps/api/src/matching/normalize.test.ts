import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeEan, parsePack, stripPack } from "./normalize";

describe("parsePack", () => {
  it("gives the same pack for 6x33cl, 33clx6 and 6 x 0,33 L", () => {
    const expected = { count: 6, amount: 330, unit: "ml" };
    for (const text of ["Coca cola zero blikje 6x33cl", "Coca cola zero blik 33clx6", "Coca cola zero 6 x 0,33 L"]) {
      assert.deepEqual(parsePack(text), expected, text);
    }
  });

  it("tells 25 cl from 33 cl", () => {
    assert.equal(parsePack("Coca cola zero 25clx6").amount, 250);
    assert.notEqual(parsePack("Coca cola zero 25clx6").amount, parsePack("Coca cola zero 33clx6").amount);
  });

  it("reads a single size as count 1 and converts to the base unit", () => {
    assert.deepEqual(parsePack("Spa 1,5L"), { count: 1, amount: 1500, unit: "ml" });
    assert.deepEqual(parsePack("Meel 2 kg"), { count: 1, amount: 2000, unit: "g" });
  });

  it("returns nulls without a pack, and does not read mm or voltages as one", () => {
    const none = { count: null, amount: null, unit: null };
    assert.deepEqual(parsePack("Buis 22mm 3G1,5mm 12V"), none);
    assert.deepEqual(parsePack(""), none);
  });

  it("is case insensitive and accepts the multiplication sign", () => {
    assert.deepEqual(parsePack("Cola 4×25CL"), { count: 4, amount: 250, unit: "ml" });
  });
});

describe("stripPack", () => {
  it("removes the pack so the numbers are not counted twice", () => {
    assert.equal(stripPack("Cola 6x33cl zero").replace(/\s+/g, " "), "Cola zero");
    assert.equal(stripPack("Buis 22mm"), "Buis 22mm");
  });
});

describe("normalizeEan", () => {
  it("accepts a valid EAN", () => {
    assert.deepEqual(normalizeEan("5449000000996"), ["5449000000996", "ok"]);
  });

  it("marks scientific notation as unrecoverable and a wrong checksum as invalid", () => {
    assert.equal(normalizeEan("5.449E+12")[1], "wetenschappelijk");
    assert.equal(normalizeEan("3.04700E+12")[1], "wetenschappelijk");
    assert.equal(normalizeEan("5449000000997")[1], "ongeldig");
  });

  it("cleans spaces, an apostrophe and a trailing .0", () => {
    assert.equal(normalizeEan("0824 263685619")[0], "0824263685619");
    assert.equal(normalizeEan("'4001044048320")[0], "4001044048320");
    assert.equal(normalizeEan("5449000000996.0")[0], "5449000000996");
  });

  it("keeps a valid 12-digit UPC-A as it is and does not pad it to 13", () => {
    assert.equal(normalizeEan("824263685619")[0], "824263685619");
  });

  it("reports empty and non-numeric input", () => {
    assert.deepEqual(normalizeEan(""), [null, "leeg"]);
    assert.deepEqual(normalizeEan(null), [null, "leeg"]);
    assert.equal(normalizeEan("abc")[1], "ongeldig");
  });
});
