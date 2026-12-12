import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CandidateIndex } from "./candidates";
import { articlesOf, ean13 } from "./test-helpers";

const EAN = ean13("544900000100");

function setup() {
  const bc = articlesOf(
    ["A1", "Sprite blik 6x33cl", EAN],
    ["A2", "Fanta orange blik 6x33cl"],
    ["A3", "Spa blauw fles 6x50cl"],
  );
  bc.forEach((article, i) => (article.embeddingHash = `hash-${i + 1}`));
  return { bc, index: new CandidateIndex(bc) };
}

describe("semantic candidates", () => {
  it("are added for an article that no hard key could place", () => {
    const { bc, index } = setup();
    const [old] = articlesOf(["P1", "Kogelkraan 3/4 FF"]);
    const found = index.candidates(old, ["hash-3"]).map((i) => bc[i].number);
    assert.deepEqual(found, ["A3"]);
  });

  it("are left out when the EAN already names a candidate", () => {
    const { bc, index } = setup();
    const [old] = articlesOf(["P1", "Kogelkraan 3/4 FF", EAN]);
    const found = index.candidates(old, ["hash-3"]).map((i) => bc[i].number);
    assert.deepEqual(found, ["A1"]);
  });

  it("are left out when the vendor article already names a candidate", () => {
    const { bc } = setup();
    bc[1].vendorArticle = "fan123"; // set before the index is built
    const index = new CandidateIndex(bc);
    const [old] = articlesOf(["P1", "Kogelkraan 3/4 FF"]);
    old.vendorArticle = "fan123";
    const found = index.candidates(old, ["hash-3"]).map((i) => bc[i].number);
    assert.deepEqual(found, ["A2"]);
  });

  it("do not duplicate a candidate the text search already found", () => {
    const { bc, index } = setup();
    const [old] = articlesOf(["P1", "Sprite blik 6x33cl"]);
    const found = index.candidates(old, ["hash-1"]).map((i) => bc[i].number);
    assert.equal(found.filter((n) => n === "A1").length, 1);
  });
});
