import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { matchArticles } from "./engine";
import { prepareEmbeddings } from "./embeddings";
import { articlesOf } from "./test-helpers";

type Call = { input_type: string; model: string; dimensions: number; encoding_format: string; input: string[]; authorization: string | null };

const KEY = "test-key-not-a-secret";
const int8Base64 = (values: number[]) => Buffer.from(Int8Array.from(values).buffer).toString("base64");
/** A 1024-byte int8 vector whose direction depends on the text, so a mix-up of vectors shows. */
const vectorFor = (text: string) => int8Base64([(text.length % 50) + 1, 1, ...Array(1022).fill(0)]);

let calls: Call[] = [];
let savedKey: string | undefined;

function mockApi(respond: (call: Call) => Response | Promise<Response>) {
  mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const call: Call = { ...body, authorization: new Headers(init.headers).get("authorization") };
    calls.push(call);
    return respond(call);
  });
}

const okResponse = (call: Call, order: (n: number) => number[] = (n) => [...Array(n).keys()]) =>
  Response.json({
    data: order(call.input.length).map((index) => ({ object: "embedding", index, embedding: vectorFor(call.input[index]) })),
  });

beforeEach(() => {
  calls = [];
  savedKey = process.env.PERPLEXITY_API_KEY;
  process.env.PERPLEXITY_API_KEY = KEY;
});

afterEach(() => {
  mock.restoreAll();
  if (savedKey === undefined) delete process.env.PERPLEXITY_API_KEY;
  else process.env.PERPLEXITY_API_KEY = savedKey;
});

describe("prepareEmbeddings", () => {
  it("sends old articles as query and BC articles as document, with the documented parameters", async () => {
    mockApi((call) => okResponse(call));
    const old = articlesOf(["P1", "Sprite blik 6x33cl"]);
    const bc = articlesOf(["A1", "Sprite blikje 6x33cl"], ["A2", "Fanta orange blikje 6x33cl"]);
    await prepareEmbeddings(old, bc);

    assert.deepEqual(calls.map((c) => [c.input_type, c.input.length]), [["query", 1], ["document", 2]]);
    for (const call of calls) {
      assert.equal(call.model, "pplx-embed-v2-context-0.6b");
      assert.equal(call.dimensions, 1024);
      assert.equal(call.encoding_format, "base64_int8");
      assert.equal(call.authorization, `Bearer ${KEY}`);
    }
  });

  it("decodes int8 to a unit vector of 1024 values and keeps the side in the content hash", async () => {
    mockApi((call) => okResponse(call));
    const [old] = [articlesOf(["P1", "Sprite blik 6x33cl"])];
    const bc = articlesOf(["A1", "Sprite blik 6x33cl"]); // the same text on both sides
    await prepareEmbeddings(old, bc);

    const vector = old[0].embedding!;
    assert.equal(vector.length, 1024);
    assert.ok(Math.abs(Math.hypot(...vector) - 1) < 1e-6);
    assert.notEqual(old[0].embeddingHash, bc[0].embeddingHash, "query and document vectors must not share a cache key");
  });

  it("puts every vector on its own article, also when the API answers out of order", async () => {
    // The vector of input n has direction (n + 1) : 1, and the answer lists the inputs in reverse order.
    mockApi((call) =>
      Response.json({
        data: [...call.input.keys()].reverse().map((index) => ({ index, embedding: int8Base64([index + 1, 1, ...Array(1022).fill(0)]) })),
      }),
    );
    const bc = articlesOf(["A1", "Sprite blikje 6x33cl"], ["A2", "Fanta orange blikje 6x33cl"], ["A3", "Spa blauw fles 6x50cl"]);
    await prepareEmbeddings(articlesOf(["P1", "Sprite"]), bc);

    bc.forEach((article, position) => {
      const [x, y] = [article.embedding![0], article.embedding![1]];
      assert.ok(Math.abs(x / y - (position + 1)) < 1e-4, `${article.number}: ${x / y}`);
    });
  });

  it("splits more than 500 texts over several requests of at most 500", async () => {
    mockApi((call) => okResponse(call));
    const rows = Array.from({ length: 501 }, (_, i) => [`B${i}`, `artikel nummer ${i} blauw`] as [string, string]);
    await prepareEmbeddings(articlesOf(["P1", "artikel"]), articlesOf(...rows));

    const documentBatches = calls.filter((c) => c.input_type === "document").map((c) => c.input.length);
    assert.deepEqual(documentBatches, [500, 1]);
  });

  it("does not call the API twice for identical texts on one side", async () => {
    mockApi((call) => okResponse(call));
    await prepareEmbeddings(articlesOf(["P1", "Sprite"]), articlesOf(["A1", "Sprite blik"], ["A2", "Sprite blik"]));
    assert.equal(calls.find((c) => c.input_type === "document")!.input.length, 1);
  });

  it("fails clearly without a key and without calling the API", async () => {
    delete process.env.PERPLEXITY_API_KEY;
    mockApi((call) => okResponse(call));
    await assert.rejects(prepareEmbeddings(articlesOf(["P1", "Sprite"]), articlesOf(["A1", "Sprite"])), /PERPLEXITY_API_KEY ontbreekt/);
    assert.equal(calls.length, 0);
  });

  it("rejects a vector of the wrong length and a wrong number of vectors", async () => {
    mockApi((call) => Response.json({ data: call.input.map((_, index) => ({ index, embedding: int8Base64([1, 2, 3]) })) }));
    await assert.rejects(prepareEmbeddings(articlesOf(["P1", "Sprite"]), articlesOf(["A1", "Sprite"])), /1024/);

    mock.restoreAll();
    mockApi(() => Response.json({ data: [] }));
    await assert.rejects(prepareEmbeddings(articlesOf(["P1", "Sprite"]), articlesOf(["A1", "Sprite"])), /onverwacht aantal/);
  });

  it("rejects an all-zero vector instead of dividing by zero", async () => {
    mockApi((call) => Response.json({ data: call.input.map((_, index) => ({ index, embedding: int8Base64(Array(1024).fill(0)) })) }));
    await assert.rejects(prepareEmbeddings(articlesOf(["P1", "Sprite"]), articlesOf(["A1", "Sprite"])), /lege embeddingvector/);
  });

  it("does not retry a client error such as a rejected key", async () => {
    mockApi(() => new Response("unauthorized", { status: 401 }));
    await assert.rejects(prepareEmbeddings(articlesOf(["P1", "Sprite"]), articlesOf(["A1", "Sprite"])), /HTTP 401/);
    assert.equal(calls.length, 1);
  });
});

describe("embeddings are optional for a run, never silent", () => {
  const old = () => articlesOf(["P1", "Sprite blik 6x33cl"]);
  const bc = () => articlesOf(["A1", "Sprite blikje 6x33cl"], ["A2", "Fanta orange blikje 6x33cl"]);

  it("falls back to the deterministic result and reports a warning", async () => {
    mockApi(() => new Response("boom", { status: 401 }));
    const warnings: string[] = [];
    const items = await matchArticles(old(), bc(), undefined, { embeddings: true, onWarning: (m) => warnings.push(m) });
    assert.equal(items[0].candidates[0].bc_no, "A1");
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /embeddings\) zijn overgeslagen/);
  });

  it("throws instead when the embeddings are required, as a measurement needs", async () => {
    mockApi(() => new Response("boom", { status: 401 }));
    await assert.rejects(matchArticles(old(), bc(), undefined, { embeddings: true, embeddingsRequired: true }), /HTTP 401/);
  });
});
