import test from "node:test";
import assert from "node:assert/strict";
import { auditCatalog, compareCatalog } from "../scripts/inventory-audit.mjs";

const edition = { title: "Networks", authors: "Writer", course_code: "CN301",
  category: "Science", read_url: "https://example.test/book" };
const book = { ...edition, total: 3, available: 1 };

test("catalogue check counts print copies without exposing reader or edition details", async () => {
  const db = { rpc(name, params) {
    assert.equal(name, "library_snapshot");
    assert.deepEqual(params, { p_reader: null });
    return { abortSignal: () => ({ data: { catalog: [book], items: [{ accession: "PRIVATE" }] } }) };
  } };
  const result = await auditCatalog(db);
  assert.equal(result.state, "drift");
  assert.equal(result.missing, result.expected);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|Networks/);
});

test("extra print titles are valid, missing and changed digital editions need review", () => {
  const print = { total: 1, available: 1, read_url: null };
  assert.deepEqual(compareCatalog([book, print], [edition]), {
    state: "verified", titles: 2, expected: 1, missing: 0, changed: 0, stock: 4, available: 2,
  });
  const drift = compareCatalog([{ ...book, title: "Different" }], [edition, { ...edition, read_url: "absent" }]);
  assert.equal(drift.missing, 1);
  assert.equal(drift.changed, 1);
  assert.equal(drift.state, "drift");
  for (const row of [{ available: -1 }, { available: 4 }, { total: 3.5 }]) {
    assert.throws(() => compareCatalog([{ ...book, ...row }], [edition]), /invalid_catalog/);
  }
});
