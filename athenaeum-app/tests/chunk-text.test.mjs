import assert from "node:assert/strict";
import test from "node:test";
import { chunkText } from "../lib/ai/chunk-text.ts";

test("short documents finish after their first chunk", () => {
  for (const length of [51, 200, 201, 250, 999]) {
    const text = "a".repeat(length);
    assert.deepEqual(chunkText(text), [text]);
  }
  assert.deepEqual(chunkText(" ".repeat(250)), []);
});

test("the last chunk keeps the tail and the requested overlap", () => {
  const first = "a".repeat(1000);
  const tail = "b".repeat(60);
  assert.deepEqual(chunkText(first + tail), [first, first.slice(-200) + tail]);
});

test("sentence boundaries are respected and oversized overlap still advances", () => {
  const sentence = "a".repeat(80) + ".";
  const text = sentence + " " + "b".repeat(80);
  assert.equal(chunkText(text, 120, 15)[0], sentence);
  assert.equal(chunkText(text, 120, 500).at(-1).at(-1), "b");
});
