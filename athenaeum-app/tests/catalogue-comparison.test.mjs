import test from "node:test";
import assert from "node:assert/strict";
import { compareEditions } from "../lib/catalogue-comparison.mjs";
import { compareCatalog } from "../scripts/inventory-audit.mjs";

const title = { title: "Algorithms", authors: "Pat", category: "CS", course_code: "CS101",
  read_url: "https://books.test/a" };
const edition = { ...title, read_url: "https://books.test/b" };
const stock = { total: 1, available: 1 };

test("same titles with different URLs remain distinct and unrelated fields stay private", () => {
  const live = [{ ...title, ...stock, id: "PRIVATE", reader_id: "PRIVATE", accession: "PRIVATE" },
    { ...stock, title: "Algorithms", read_url: null }];
  const rows = compareEditions(live, [edition, title]);
  assert.deepEqual(rows.map(row => row.status), ["missing", "matched"]);
  assert.doesNotMatch(JSON.stringify(rows), /PRIVATE|books.test/);
  assert.equal(compareCatalog(live, [edition, title]).missing, 1);
});

test("one changed book counts once while preserving all field differences", () => {
  const live = [{ ...title, ...stock, authors: "Jo", category: "Science", course_code: null }];
  const [entry] = compareEditions(live, [title]);
  assert.equal(entry.status, "changed");
  assert.deepEqual(entry.changes, [
    { field: "authors", reference: "Pat", actual: "Jo" },
    { field: "category", reference: "CS", actual: "Science" },
    { field: "course_code", reference: "CS101", actual: null },
  ]);
  assert.equal(compareCatalog(live, [title]).changed, 1);
});

test("ambiguous identities and non-text fields cannot become a comparison", () => {
  for (const bad of [null, { ...title, title: " " }, { ...title, read_url: "" },
    { ...title, authors: {} }]) {
    assert.throws(() => compareEditions([], [bad]), /invalid_manifest/);
  }
  assert.throws(() => compareEditions([], [title, title]), /invalid_manifest/);
  assert.throws(() => compareEditions([title, title], [title]), /invalid_catalog/);
  assert.throws(() => compareEditions([{ ...title, title: {} }], [title]), /invalid_catalog/);
});
