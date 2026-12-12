import test from "node:test";
import assert from "node:assert/strict";
import { readInventoryBody, readInventoryCsv, validateInventoryCsv } from "../lib/inventory-csv.ts";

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

const header = "accession,isbn,title,authors,category\n";

test("equivalent editions share one ISBN even with a lowercase X check character", () => {
  const csv = header + "A,0-8044-2957-x,Title,Author,CS\nB,9780804429573,Title,Author,CS";
  const result = validateInventoryCsv(csv);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.inputs.map(row => [row.isbn, row.isbn10]),
    [["9780804429573", "080442957X"], ["9780804429573", "080442957X"]]);
  const modern = validateInventoryCsv(header + "C,9791090636071,Title,Author,CS");
  assert.equal(modern.inputs[0].isbn10, null);
});

test("rejects bad check digits, duplicate copies and inconsistent edition metadata together", () => {
  const csv = header + ["A,0-306-40615-2,Title,Author,CS", "A,9780306406157,Title,Author,CS",
    "B,9780306406157,New,Author,CS", "C,0306406153,Title,Author,CS", "D,9780306406159,Title,Author,CS",
    "E,9780306406157,,Author,CS"].join("\n");
  const result = validateInventoryCsv(csv);
  assert.deepEqual(result.inputs, []);
  assert.deepEqual(result.issues.map(error => error.line), [3, 4, 5, 6, 7]);
});

test("existing title imports accept only copy numbers and real UUID syntax", () => {
  const id = "8f796a7d-5271-479b-b2d0-56c0f521f350";
  assert.deepEqual(validateInventoryCsv("book_id,accession\n" + id + ", 00021 ").inputs,
    [{ line: 2, book_id: id, accession: "00021" }]);
  for (const row of ["bad,X,", id + ",, ", id + ",X,New title", id + "," + "X".repeat(81) + ",", id + ',"A\nB",']) {
    assert.deepEqual(validateInventoryCsv("book_id,accession,title\n" + row).inputs, []);
  }
});

test("request body reader enforces the byte ceiling even without a reliable length header", async () => {
  const request = (parts, headers = {}) => new Request("http://localhost/api/library/inventory", {
    method: "POST", duplex: "half", headers: { "Content-Type": "text/csv; charset=utf-8", ...headers },
    body: new ReadableStream({ start(controller) {
      for (const part of parts) controller.enqueue(part);
      controller.close();
    } }),
  });
  const source = new TextEncoder().encode("資料");
  const result = await readInventoryBody(request([source.slice(0, 2), source.slice(2)]));
  assert.deepEqual(result, { text: "資料" });
  assert.equal((await readInventoryBody(request([source.slice(0, 2)]))).status, 400);
  assert.equal((await readInventoryBody(request([source], { "Content-Type": "application/json" }))).status, 415);
  assert.equal((await readInventoryBody(request([source], { "Content-Length": "500000" }))).status, 413);
  const limit = new Uint8Array(256 * 1024);
  assert.equal((await readInventoryBody(request([limit, source], { "Content-Length": "1" }))).status, 413);
  assert.equal((await readInventoryBody(request([limit, source]))).status, 413);
});
