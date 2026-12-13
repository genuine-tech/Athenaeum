import test from "node:test";
import assert from "node:assert/strict";
import { groundedAnswer } from "../lib/ai/tutor-evidence.ts";

const passages = [
  { resourceId: "a", content: "The new root is 20." },
  { resourceId: "b", content: "Rotate left at 10,\nthen right at 30." },
  { resourceId: "c", content: "Unused retrieval result." },
];
const part = { text: "Rotate left, then right.", source: 2, quote: "Rotate left at 10, then right at 30." };
const other = { text: "The root becomes 20.", source: 1, quote: passages[0].content };

test("only cited resources appear, in first-use order, with evidence for each paragraph", () => {
  const result = groundedAnswer({ parts: [part, other, part] }, passages);
  assert.deepEqual(result.citedResourceIds, ["b", "a"]);
  assert.equal(result.evidence.length, 3);
  assert.match(result.answer, /\[Source: b\].*\[Source: a\]/s);
  assert.deepEqual(groundedAnswer({ parts: [] }, passages).citedResourceIds, []);
});

test("reject the whole answer for invented quotes, foreign IDs and mismatched sources", () => {
  for (const changes of [
    { source: 0 }, { source: 4 }, { source: "2" }, { source: 1 },
    { quote: "Rotate right at 10." }, { quote: " " }, { text: "[Source: forged]" },
  ]) assert.throws(() => groundedAnswer({ parts: [other, { ...part, ...changes }] }, passages));
  for (const raw of [null, {}, { parts: [null] }, { parts: Array(9).fill(part) }])
    assert.throws(() => groundedAnswer(raw, passages));
});
