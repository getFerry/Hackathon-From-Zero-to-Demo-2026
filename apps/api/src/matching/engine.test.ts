import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchArticles } from "./engine";
import { computeMetrics } from "./metrics";
import { articlesOf, ean13 } from "./test-helpers";

const cola = ean13("544900000099");
const colaZero = ean13("544900000100");
const fanta = ean13("544900000200");

const bc = articlesOf(
  ["A0001", "Coca cola zero blikje 6x33cl", colaZero],
  ["A0002", "Coca cola blikje 6x33cl", cola],
  ["A0003", "Fanta orange blikje 6x33cl", fanta],
  ["A0004", "Sprite blikje 6x33cl"],
  ["A0005", "Jupiler pils tray 24x25cl"],
);

describe("matchArticles", () => {
  it("puts the Spuntini examples in the right buckets", async () => {
    const old = articlesOf(
      ["P0131", "Coca cola zero blik 33clx6", colaZero], // same article, other notation
      ["P0132", "Coca cola zero 25clx6"], // 25 cl does not exist yet
      ["P0133", "Coca cola light blik 6x33cl"], // a variant BC does not have
      ["P0134", "Sprite blik 33clx6"], // no EAN, but name and pack are equal
      ["P0135", "Spa blauw fles 6x50cl"], // not in BC at all
    );
    const items = await matchArticles(old, bc);
    const by = Object.fromEntries(items.map((i) => [i.old.number, i]));

    assert.equal(by.P0131.bucket, "exists");
    assert.equal(by.P0131.candidates[0].bc_no, "A0001");
    assert.ok(by.P0131.candidates[0].reasons.includes("EAN gelijk"));
    assert.equal(by.P0132.bucket, "doubt");
    assert.ok(by.P0132.candidates[0].vetoes.some((v) => v.startsWith("Inhoud verschilt")));
    assert.notEqual(by.P0133.bucket, "exists");
    assert.equal(by.P0134.bucket, "exists");
    assert.equal(by.P0134.candidates[0].bc_no, "A0004");
    assert.equal(by.P0135.bucket, "new");
    assert.deepEqual(by.P0135.candidates, []);
  });

  it("never lets a vetoed candidate through, whatever the score", async () => {
    const items = await matchArticles(articlesOf(["P1", "Coca cola zero 25clx6", colaZero]), bc);
    assert.notEqual(items[0].bucket, "exists");
    assert.ok(items[0].score <= 0.89);
  });

  it("keeps the contract shape and a sentence of explanation for every item", async () => {
    const [item] = await matchArticles(articlesOf(["P0131", "Coca cola zero blik 33clx6", colaZero]), bc);
    assert.deepEqual(Object.keys(item).sort(), ["bucket", "candidates", "decision", "explanation", "old", "old_key", "score"]);
    assert.deepEqual(Object.keys(item.candidates[0]).sort(), ["bc_no", "description", "ean", "reasons", "score", "vetoes"]);
    assert.equal(item.decision, null);
    assert.match(item.explanation, /\.$/);
  });

  it("reports progress up to 1", async () => {
    const seen: number[] = [];
    await matchArticles(articlesOf(["P1", "Sprite blik 6x33cl"]), bc, (p) => seen.push(p));
    assert.equal(seen.at(-1), 1);
  });

  it("keeps a unique old_key for a repeated number", async () => {
    const items = await matchArticles(articlesOf(["P1", "Sprite blik 6x33cl"], ["P1", "Fanta orange blik 6x33cl"]), bc);
    assert.deepEqual(items.map((i) => i.old_key), ["P1", "P1#2"]);
  });
});

describe("computeMetrics", () => {
  it("counts a wrong auto link and a missed pair against the key", async () => {
    const old = articlesOf(["P1", "Coca cola zero blik 33clx6", colaZero], ["P2", "Sprite blik 33clx6"], ["P3", "Spa blauw fles 6x50cl"]);
    const items = await matchArticles(old, bc);
    const truth = new Map([
      ["P1", new Set(["A0001"])],
      ["P2", new Set(["A0003"])], // the key says Fanta: the Sprite auto link is wrong
      ["P3", new Set<string>()],
    ]);
    const metrics = computeMetrics(items, truth, 1.234);
    assert.equal(metrics.wrong_auto, 1);
    assert.equal(metrics.precision, 0.5);
    assert.equal(metrics.recall, 0.5);
    assert.equal(metrics.seconds, 1.2);
  });

  it("leaves what it cannot know empty without an answer key", async () => {
    const items = await matchArticles(articlesOf(["P1", "Sprite blik 6x33cl"]), bc);
    const metrics = computeMetrics(items, null, 1);
    assert.deepEqual([metrics.precision, metrics.recall, metrics.wrong_auto], [null, null, null]);
    assert.equal(metrics.review_share, 0);
  });
});
