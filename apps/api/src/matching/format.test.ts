import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import type { Article } from "./article";
import { acceptDescription, acceptUnit, formatNewItems, importEan } from "./format";

const bcArticle = (description: string, unitRaw: string) => ({ description, unitRaw }) as Article;
const bc = [bcArticle("Jupiler Pils 24 x 25 cl", "PAK"), bcArticle("Spa Reine 6 x 1,5 L", "PAK"), bcArticle("Fles", "STUK")];
const old = (number: string, description: string, unit: string | null = "stuk") => ({ number, description, ean: null, unit });

let requests: { messages: { content: string }[] }[] = [];
let savedKey: string | undefined;

beforeEach(() => {
  requests = [];
  savedKey = process.env.DEEPSEEK_API_KEY;
  process.env.DEEPSEEK_API_KEY = "test-key-not-a-secret";
});

afterEach(() => {
  mock.restoreAll();
  if (savedKey === undefined) delete process.env.DEEPSEEK_API_KEY;
  else process.env.DEEPSEEK_API_KEY = savedKey;
});

function mockApi(rows: unknown) {
  mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    return Response.json({ choices: [{ message: { content: JSON.stringify({ rows }) } }] });
  });
}

describe("acceptDescription", () => {
  it("accepts a new spelling that keeps the numbers, in any order", () => {
    assert.equal(acceptDescription("Jupiler Lager 24x25cl", "Jupiler Pils 24 x 25 cl"), "Jupiler Pils 24 x 25 cl");
    assert.equal(acceptDescription("Spa 6 x 0.33 L", "Spa 6 x 0,33 L"), "Spa 6 x 0,33 L");
    assert.equal(acceptDescription("Cola 33clx6", "Cola 6 x 33 cl"), "Cola 6 x 33 cl");
  });

  it("keeps the original when a number changes or the proposal is empty or not text", () => {
    assert.equal(acceptDescription("Spa 150clx6", "Spa 6 x 1,5 L"), "Spa 150clx6");
    assert.equal(acceptDescription("Spa 6x33cl", "Spa 12 x 33 cl"), "Spa 6x33cl");
    assert.equal(acceptDescription("Spa 6x33cl", "  "), "Spa 6x33cl");
    assert.equal(acceptDescription("Spa 6x33cl", 42), "Spa 6x33cl");
  });
});

describe("acceptUnit", () => {
  const allowed = new Map([["pak", "PAK"]]);
  it("takes a unit BC uses, spelled the BC way, and drops anything else", () => {
    assert.equal(acceptUnit("stuk", "pak", allowed), "PAK");
    assert.equal(acceptUnit("stuk", "doos", allowed), "stuk");
    assert.equal(acceptUnit("stuk", "", allowed), "stuk");
  });
});

describe("importEan", () => {
  it("repairs what rules can repair and empties what cannot be trusted", () => {
    assert.equal(importEan("5410000000019"), "5410000000019");
    assert.equal(importEan("5,42000E+12"), "");
    assert.equal(importEan(null), "");
  });
});

describe("formatNewItems", () => {
  it("returns the originals without asking DeepSeek when there is no key", async () => {
    delete process.env.DEEPSEEK_API_KEY;
    mockApi([]);
    const result = await formatNewItems([old("X1", "Spa 6x33cl")], bc);
    assert.equal(requests.length, 0);
    assert.deepEqual(result.get("X1"), { description: "Spa 6x33cl", unit: "stuk" });
  });

  it("applies the checked proposals and shows DeepSeek BC examples and units", async () => {
    mockApi([
      { ref: 0, description: "Spa Reine 6 x 33 cl", unit: "pak" },
      { ref: 1, description: "Duvel 12 x 33 cl", unit: "doos" }, // changed number, unknown unit: both dropped
    ]);
    const result = await formatNewItems([old("X1", "SPA reine 33clx6"), old("X2", "Duvel 4x33cl")], bc);
    assert.deepEqual(result.get("X1"), { description: "Spa Reine 6 x 33 cl", unit: "PAK" });
    assert.deepEqual(result.get("X2"), { description: "Duvel 4x33cl", unit: "stuk" });
    const asked = JSON.parse(requests[0].messages[1].content) as { examples: string[]; units: string[] };
    assert.ok(asked.examples.includes("Jupiler Pils 24 x 25 cl"));
    assert.deepEqual(asked.units.sort(), ["PAK", "STUK"]);
  });

  it("keeps the originals of a batch that keeps failing", async () => {
    mock.method(globalThis, "fetch", async () => new Response("overloaded", { status: 503 }));
    mock.method(console, "warn", () => {});
    const result = await formatNewItems([old("X1", "Spa 6x33cl")], bc);
    assert.deepEqual(result.get("X1"), { description: "Spa 6x33cl", unit: "stuk" });
  });
});
