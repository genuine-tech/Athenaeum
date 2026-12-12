import assert from "node:assert/strict";
import test from "node:test";
import { campusDate, checkTicketPdf, ticketLimit, ticketPath, ticketStatus, validTicketDate } from "../lib/exam-ticket.ts";

const revision = "042aa310-d39d-4d76-b51b-70f374abe3da";
const metadata = { expiry: "2028-02-29", revision, digest: "a".repeat(64) };
const file = { size: 2048, contentType: "application/pdf", metadata };

test("only a Supabase account UUID can identify a ticket", () => {
  assert.equal(ticketPath(revision), revision + "/current.pdf");
  for (const id of ["", "student@example.test", "../", revision + "/file"]) {
    assert.throws(() => ticketPath(id));
  }
});

test("tickets stay available through the end of the stated campus day", () => {
  const before = campusDate(new Date("2028-02-29T18:29:59Z"));
  const after = campusDate(new Date("2028-02-29T18:30:00Z"));
  assert.equal(before, "2028-02-29");
  assert.equal(after, "2028-03-01");
  assert.equal(validTicketDate("2027-02-29"), false);
  assert.equal(validTicketDate("2028-02-29T00:00:00Z"), false);
  assert.deepEqual(ticketStatus(file, before), {
    state: "ready", expiry: before, bytes: file.size, revision,
  });
  assert.deepEqual(ticketStatus(file, after), { state: "expired" });
});

test("missing, malformed and oversize files never become ready", () => {
  for (const patch of [
    { metadata: {} }, { size: 0 }, { size: ticketLimit + 1 }, { size: NaN },
    { contentType: "text/html" }, { metadata: { ...metadata, digest: "unknown" } },
    { metadata: { ...metadata, revision: "" } },
  ]) assert.throws(() => ticketStatus({ ...file, ...patch }));
});

test("PDF envelope checks reject truncated and mislabeled documents", () => {
  assert.ok(checkTicketPdf(Buffer.from("%PDF-1.7\nexample\n%%EOF\r\n")));
  assert.ok(!checkTicketPdf(Buffer.from("%PDF-1.7\n")));
  assert.ok(!checkTicketPdf(Buffer.from("<html>\n%%EOF")));
  assert.ok(!checkTicketPdf(Buffer.alloc(ticketLimit + 1)));
});
