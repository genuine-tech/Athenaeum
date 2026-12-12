import assert from "node:assert/strict";
import test from "node:test";
import { documentKind, documents, campusDate, checkDocumentPdf, documentLimit, documentPath, documentStatus, validDocumentDate } from "../lib/campus-document.ts";

const revision = "042aa310-d39d-4d76-b51b-70f374abe3da";
const metadata = { expiry: "2028-02-29", revision, digest: "a".repeat(64) };
const file = { size: 2048, contentType: "application/pdf", metadata };

test("only a Supabase account UUID can identify a ticket", () => {
  assert.equal(documentPath(revision), revision + "/current.pdf");
  for (const id of ["", [revision], null, "student@example.test", "../", revision + "/file"]) {
    assert.throws(() => documentPath(id));
  }
});

test("tickets stay available through the end of the stated campus day", () => {
  const before = campusDate(new Date("2028-02-29T18:29:59Z"));
  const after = campusDate(new Date("2028-02-29T18:30:00Z"));
  assert.equal(before, "2028-02-29");
  assert.equal(after, "2028-03-01");
  assert.equal(validDocumentDate("2027-02-29"), false);
  assert.equal(validDocumentDate("2028-02-29T00:00:00Z"), false);
  assert.deepEqual(documentStatus(file, before), {
    state: "ready", expiry: before, bytes: file.size, revision,
  });
  assert.deepEqual(documentStatus(file, after), { state: "expired" });
});

test("missing, malformed and oversize files never become ready", () => {
  for (const patch of [
    { metadata: {} }, { size: 0 }, { size: documentLimit + 1 }, { size: NaN },
    { contentType: "text/html" }, { metadata: { ...metadata, digest: "unknown" } },
    { metadata: { ...metadata, revision: "" } },
    { metadata: { ...metadata, revision: "-".repeat(36) } },
  ]) assert.throws(() => documentStatus({ ...file, ...patch }));
});

test("PDF envelope checks reject truncated and mislabeled documents", () => {
  assert.ok(checkDocumentPdf(Buffer.from("%PDF-1.7\nexample\n%%EOF\r\n")));
  assert.ok(!checkDocumentPdf(Buffer.from("%PDF-1.7\n")));
  assert.ok(!checkDocumentPdf(Buffer.from("<html>\n%%EOF")));
  assert.ok(!checkDocumentPdf(Buffer.alloc(documentLimit + 1)));
});

test("accounts have separate fixed destinations for exam and fee documents", () => {
  assert.equal(documents[documentKind("hall-ticket")].bucket, "exam-tickets");
  assert.equal(documents[documentKind("fee-statement")].bucket, "fee-statements");
  assert.notEqual(documents["hall-ticket"].filename, documents["fee-statement"].filename);
  for (const value of [null, "", "resources", "__proto__", "../exam-tickets"]) {
    assert.throws(() => documentKind(value));
  }
});
