import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { copyNumbersCsv, displayIssue, inventoryTemplate, inventoryTotals } from "../lib/inventory.ts";
import { validateInventoryCsv } from "../lib/inventory-csv.ts";

test("manual copy numbers round-trip through the same parser as file uploads", () => {
  const book = randomUUID();
  const csv = copyNumbersCsv(book, '  0001  \r\n\r\nA,2\nC"3');
  const result = validateInventoryCsv(csv);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.inputs.map(x => [x.book_id, x.accession]), [
    [book, "0001"], [book, "A,2"], [book, 'C"3'],
  ]);
  const duplicate = validateInventoryCsv(copyNumbersCsv(book, " \nA\nB\nA")).issues[0];
  assert.deepEqual(displayIssue(duplicate, "copies"), { line: 4, problem: "Copy number repeats line 2." });
  assert.deepEqual(displayIssue(duplicate, "csv"), duplicate);
});

test("downloadable template matches server columns", () => {
  const { inputs, issues } = validateInventoryCsv(inventoryTemplate + "001,0306406152,A,B,C,,,");
  assert.deepEqual(issues, []);
  assert.equal(inputs[0].accession, "001");
});

test("reviews count distinct new editions, all added copies, and unchanged copies", () => {
  const entries = [
    { action: "create", isbn: "A" }, { action: "create", isbn: "A" },
    { action: "create", isbn: "B" }, { action: "skip", isbn: "C" },
    { action: "add", isbn: null },
  ];
  assert.deepEqual(inventoryTotals(entries), { copies: 4, editions: 2, skipped: 1 });
});
