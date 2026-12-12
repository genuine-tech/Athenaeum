import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { matchesBook, parseLibraryAction, readingLink } from "../lib/library.ts";

test("only the server supplies identity, stock and deadlines", () => {
  const target = randomUUID();
  const hold = { action: "hold", target };
  assert.deepEqual(parseLibraryAction(hold), hold);
  for (const value of [null, [], 123, {}, { ...hold, reader: randomUUID() },
    { ...hold, role: "admin" }, { ...hold, due: "2099-01-01" },
    { ...hold, target: "test" }, { ...hold, action: "issue" }, { ...hold, action: "checkout" }]) {
    assert.equal(parseLibraryAction(value), null);
  }
  const desk = { action: "return", target };
  assert.equal(parseLibraryAction({ ...desk, accession: " " }), null);
  assert.equal(parseLibraryAction({ ...desk, accession: "a".repeat(81) }), null);
  assert.deepEqual(parseLibraryAction({ ...desk, accession: " A2 " }), { ...desk, accession: "A2" });
});

test("search combines course, author and shelf and handles ISBN punctuation", () => {
  const book = { title: "Data Structures", authors: "Pat Morin", course_code: "DS101",
    isbn: "978-0-01-230", rack: "East Wing" };
  for (const term of ["", "morIN ds101   data", "978001230", "978 0-01", "east"]) {
    assert.ok(matchesBook(book, term));
  }
  assert.equal(matchesBook({ ...book, isbn: null }, "978"), false);
  assert.equal(matchesBook(book, "data biology"), false);
});

test("only absolute, credential-free HTTPS links are offered to readers", () => {
  for (const url of [null, "#", "//test.test", "javascript:void(0)", "https://a:b@test.test", "http://test.test"])
    assert.equal(readingLink(url), null);
  assert.equal(readingLink("https://opendatastructures.org"), "https://opendatastructures.org/");
});

test("both printed ISBN forms find the same edition after import", () => {
  const canonical = { title: "Physics", isbn: "9780804429573" };
  const legacy = { title: "Physics", isbn: "0-8044-2957-X" };
  for (const book of [canonical, legacy]) {
    for (const query of ["ISBN-10: 0-8044-2957-X", "080442957x", "978–0–8044–2957–3", "ISBN 9780804429573"]) {
      assert.ok(matchesBook(book, query), query);
    }
  }
  assert.equal(matchesBook(canonical, "0804429579"), false);
  assert.equal(matchesBook(legacy, "9790804429573"), false);
});
