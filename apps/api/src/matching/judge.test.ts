import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { addDeepSeekAdvice } from "./judge";
import type { Item } from "./types";

const candidate = (bc_no: string, vetoes: string[] = []) => ({
  bc_no, description: `artikel ${bc_no}`, ean: null, score: 0.8, reasons: [], vetoes,
});

const item = (key: string, bucket: Item["bucket"], candidates = [candidate("A1")]): Item => ({
  old_key: key,
  old: { number: key, description: `oud ${key}`, ean: null, unit: null },
  bucket,
  score: 0.8,
  explanation: "uitleg",
  decision: null,
  candidates,
});

const reply = (advice: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify({ advice }) } }] });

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

function mockApi(respond: (call: number) => Response) {
  mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    return respond(requests.length);
  });
}

describe("addDeepSeekAdvice", () => {
  it("does nothing without a key, so the pipeline works without DeepSeek", async () => {
    delete process.env.DEEPSEEK_API_KEY;
    mockApi(() => reply([]));
    const items = [item("P1", "doubt")];
    await addDeepSeekAdvice(items);
    assert.equal(requests.length, 0);
    assert.equal(items[0].judge_advice, undefined);
  });

  it("asks only about doubt items that have a candidate", async () => {
    mockApi(() => reply([{ ref: 0, recommendation: "match", bc_no: "A1", explanation: "gelijk" }]));
    const items = [item("P1", "exists"), item("P2", "new", []), item("P3", "doubt", []), item("P4", "doubt")];
    await addDeepSeekAdvice(items);
    const asked = JSON.parse(requests[0].messages[1].content) as { old: string }[];
    assert.deepEqual(asked.map((a) => a.old), ["oud P4"]);
    assert.equal(items[3].judge_advice?.recommendation, "match");
    assert.equal(items[0].judge_advice, undefined);
  });

  it("never changes bucket, score, candidates or decision, whatever the model says", async () => {
    mockApi(() => reply([{ ref: 0, recommendation: "match", bc_no: "A1", explanation: "zeker" }]));
    const items = [item("P1", "doubt")];
    const before = structuredClone(items[0]);
    await addDeepSeekAdvice(items);
    const { judge_advice, ...rest } = items[0];
    assert.equal(judge_advice?.recommendation, "match");
    assert.deepEqual(rest, before);
  });

  it("turns a match on a candidate with a veto into doubt", async () => {
    mockApi(() => reply([{ ref: 0, recommendation: "match", bc_no: "A1", explanation: "lijkt gelijk" }]));
    const items = [item("P1", "doubt", [candidate("A1", ["Inhoud verschilt: 25 cl tegenover 33 cl"])])];
    await addDeepSeekAdvice(items);
    assert.deepEqual(items[0].judge_advice, { recommendation: "twijfel", bc_no: null, explanation: "lijkt gelijk" });
  });

  it("turns a match on a candidate that was never offered into doubt", async () => {
    mockApi(() => reply([{ ref: 0, recommendation: "match", bc_no: "ZZ9", explanation: "verzonnen" }]));
    const items = [item("P1", "doubt")];
    await addDeepSeekAdvice(items);
    assert.equal(items[0].judge_advice?.recommendation, "twijfel");
    assert.equal(items[0].judge_advice?.bc_no, null);
  });

  it("ignores rows with an unknown ref or recommendation, and caps the explanation", async () => {
    mockApi(() => reply([
      { ref: 7, recommendation: "match", bc_no: "A1", explanation: "x" },
      { ref: 0, recommendation: "automatisch_bevestigen", bc_no: "A1", explanation: "x" },
      { ref: 1, recommendation: "geen_match", bc_no: null, explanation: "y".repeat(900) },
    ]));
    const items = [item("P1", "doubt"), item("P2", "doubt")];
    await addDeepSeekAdvice(items);
    assert.equal(items[0].judge_advice, undefined);
    assert.equal(items[1].judge_advice?.explanation.length, 500);
  });

  it("keeps the advice of the batches that worked and reports the failed one", async () => {
    mockApi((call) => (call <= 2 ? new Response("overloaded", { status: 503 }) : reply([{ ref: 10, recommendation: "geen_match", bc_no: null, explanation: "ander artikel" }])));
    const items = Array.from({ length: 11 }, (_, i) => item(`P${i}`, "doubt")); // batch size is 10: two batches, the first retried once
    await assert.rejects(addDeepSeekAdvice(items), /1 van 2 adviesbatches mislukt: DeepSeek API gaf HTTP 503/);
    assert.equal(items[0].judge_advice, undefined);
    assert.equal(items[10].judge_advice?.recommendation, "geen_match");
  });

  it("retries a batch once when the model returns malformed JSON", async () => {
    const broken = Response.json({ choices: [{ message: { content: '{"advice":[{"ref":0,"explanation":"te "kort""}]}' } }] });
    mockApi((call) => (call === 1 ? broken : reply([{ ref: 0, recommendation: "match", bc_no: "A1", explanation: "gelijk" }])));
    const items = [item("P1", "doubt")];
    await addDeepSeekAdvice(items);
    assert.equal(requests.length, 2);
    assert.equal(items[0].judge_advice?.recommendation, "match");
  });
});
