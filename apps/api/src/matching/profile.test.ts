import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { profileColumn, shape } from "./profile";

describe("profileColumn", () => {
  it("counts empties, distinct values, lengths, patterns and top values", () => {
    const profile = profileColumn(["AB-1", "AB-1", "CD-22", "", "  "]);
    assert.equal(profile.row_count, 5);
    assert.equal(profile.empty_count, 2);
    assert.equal(profile.distinct_count, 2);
    assert.deepEqual([profile.min_length, profile.avg_length, profile.max_length], [4, 4.3, 5]);
    assert.deepEqual(profile.patterns, [
      { pattern: "AA-9", count: 2, example: "AB-1" },
      { pattern: "AA-99", count: 1, example: "CD-22" },
    ]);
    assert.deepEqual(profile.top_values[0], { value: "AB-1", count: 2 });
  });

  it("has no lengths for an empty column", () => {
    const profile = profileColumn(["", ""]);
    assert.equal(profile.min_length, null);
    assert.deepEqual(profile.patterns, []);
  });

  it("shapes accented letters as letters", () => {
    assert.equal(shape("Café 3x"), "AAAA 9A");
  });
});
