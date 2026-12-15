import assert from "node:assert/strict";
import test from "node:test";
import { orderResults, readVaultSort } from "../lib/vault-sort.ts";

const items = [
  { title: "Unit 10", created_at: "2026-03-01", upvotes: 1 },
  { title: "Unit 2", created_at: "2026-01-01", upvotes: 3 },
  { title: "Appendix", created_at: "", upvotes: 1 },
];

test("default and unknown sorts preserve server relevance", () => {
  for (const query of ["", "sort=unknown", "sort=constructor"]) {
    assert.equal(orderResults(items, readVaultSort(new URLSearchParams(query))), items);
  }
});

test("titles use natural order and do not mutate relevance", () => {
  const sort = readVaultSort(new URLSearchParams("sort=title"));
  assert.deepEqual(orderResults(items, sort), [items[2], items[1], items[0]]);
  assert.equal(items[0].title, "Unit 10");
});

test("vote ties retain original order and undated items come last by date", () => {
  assert.deepEqual(orderResults(items, "votes"), [items[1], items[0], items[2]]);
  assert.deepEqual(orderResults([...items].reverse(), "newest"), items);
});
