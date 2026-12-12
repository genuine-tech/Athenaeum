import test from "node:test";
import assert from "node:assert/strict";
import { readInventoryCsv } from "../lib/inventory-csv.ts";

test("spreadsheet CSV retains leading zeroes, quoted authors, Unicode and file line numbers", () => {
  const csv = '\uFEFFISBN, AccessION, authors,title\r\n\r\n9780262046305,0012,"A, B","A ""quoted"" title – हिन्दी"\r\n';
  const result = readInventoryCsv(csv);
  assert.deepEqual(result, { rows: [{ line: 3, fields: {
    isbn: "9780262046305", accession: "0012", authors: "A, B", title: 'A "quoted" title – हिन्दी',
  } }], issues: [] });
});

test("rejects unexpected or duplicate headers, malformed quotes and binary input", () => {
  for (const csv of ["", "accession,isbn", "isbn,title\n1,A", "accession,isbn,reader_id\nA,1,B",
    "accession,isbn,ISBN\nA,1,1", 'accession,isbn\n"A,1', "accession,isbn\n\0A,1"]) {
    assert.ok(readInventoryCsv(csv).issues.length, csv);
  }
  const result = readInventoryCsv("accession,isbn\nA,1\n\nB,2,3\nC");
  assert.deepEqual(result.issues.map(issue => issue.line), [4, 5]);
});

test("batch and byte limits reject the entire input without truncating", () => {
  const full = "accession,isbn\n" + "A,1\n".repeat(200);
  assert.equal(readInventoryCsv(full).rows.length, 200);
  for (const csv of [full + "B,2\n", "accession,isbn\n" + "A".repeat(4100) + ",1",
    "accession,isbn\n" + "書".repeat(90000) + ",1"]) {
    assert.equal(readInventoryCsv(csv).rows.length, 0);
    assert.ok(readInventoryCsv(csv).issues.length);
  }
});
