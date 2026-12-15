import assert from "node:assert/strict";
import test from "node:test";
import { answerWithReferences, buildSources } from "../lib/chat-presentation.ts";

test("evidence follows citation order and deduplicates repeated passages", () => {
  const sources = buildSources({
    cited_resource_ids: ["b", "a", "b", null],
    source_titles: { a: "Networks", b: "Algorithms" },
    evidence: [
      { resourceId: "a", quote: "Network text" },
      { resourceId: "b", quote: "Algorithm text" },
      { resourceId: "b", quote: "Algorithm text" },
      { resourceId: "c", quote: "Not cited" },
    ],
  });
  assert.deepEqual(sources, [
    { id: "b", title: "Algorithms", quotes: ["Algorithm text"] },
    { id: "a", title: "Networks", quotes: ["Network text"] },
  ]);
});

test("a missing title or passage cannot break the source list", () => {
  assert.deepEqual(buildSources({ cited_resource_ids: ["x"], evidence: [null] }),
    [{ id: "x", title: "Library resource 1", quotes: [] }]);
  assert.deepEqual(buildSources({}), []);
});

test("copies and exports use the same citation numbers and links as the answer", () => {
  const text = answerWithReferences("Read [Source: b] and [Source: a].",
    [{ id: "a", title: "A" }, { id: "b", title: "B" }], "https://example.org", true);
  assert.ok(text.startsWith("Read [2] and [1]."));
  assert.ok(text.includes("Related reading"));
  assert.ok(text.includes("2. [B](https://example.org/resources/b)"));
  assert.equal(answerWithReferences("No citations", [], ""), "No citations");
});
