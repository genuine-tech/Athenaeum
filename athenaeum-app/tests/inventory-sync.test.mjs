import test from "node:test";
import assert from "node:assert/strict";
import { synchronize, deliveryHistory } from "../scripts/inventory-sync.mjs";

const csv = "accession,isbn,title,authors,category\n1,0306406152,Title,Author,Science";
const read = () => csv;
const revision = "a".repeat(64);
const plan = { state: "review", revision, entries: [{ accession: "1", action: "create", isbn: "9780306406157" }] };

test("sync previews by default, fails closed and only commits a matching plan", async () => {
  let writes = 0;
  function rpc(rows, expected) {
    if (expected === null) return plan;
    assert.equal(expected, revision);
    assert.equal(rows[0].isbn, "9780306406157");
    writes++;
    return { state: "applied", added: 1 };
  }
  assert.equal((await synchronize({ read, rpc })).state, "preview");
  assert.equal((await synchronize({ read, rpc, apply: true, maxAdd: 0 })).state, "limit");
  const values = [csv, csv + " changed"];
  assert.equal((await synchronize({ read: () => values.shift(), rpc, apply: true })).state, "source_changed");
  assert.equal(writes, 0);
  assert.equal((await synchronize({ read, rpc, apply: true })).state, "applied");
  assert.equal(writes, 1);
});

test("changed stock, malformed responses and lost replies never trigger blind retries", async () => {
  for (const state of ["changed", "forbidden"]) {
    let calls = 0;
    const rpc = () => ++calls === 1 ? plan : { state };
    assert.equal((await synchronize({ read, rpc, apply: true })).state, state);
    assert.equal(calls, 2);
  }
  for (const invalid of [{ ...plan, revision: "" }, { ...plan, entries: [] },
    { ...plan, entries: [{ accession: "other", action: "create" }] }]) {
    await assert.rejects(synchronize({ read, rpc: () => invalid, apply: true }), /invalid_plan/);
  }
  const current = { ...plan, entries: [{ ...plan.entries[0], action: "skip" }] };
  let calls = 0;
  const rpc = () => [plan, {}, current][calls++];
  await assert.rejects(synchronize({ read, rpc, apply: true }), /unconfirmed_write/);
  assert.equal(calls, 2);
  assert.equal((await synchronize({ read, rpc, apply: true })).state, "current");
  assert.equal(calls, 3);
});

test("malformed deliveries never reach the database", async () => {
  const result = await synchronize({ read: () => csv + "\nextra", rpc: assert.fail, apply: true });
  assert.equal(result.state, "blocked");
  assert.equal(result.issues[0].line, 3);
});

test("missing copy counts ignore failed deliveries and reveal no accessions", async () => {
  const history = deliveryHistory();
  const rpc = rows => ({ ...plan, entries: rows.map(({ accession }) => ({ accession, action: "skip" })) });
  const sync = text => synchronize({ read: () => text, rpc, history, apply: true });
  const first = await sync(csv + "\nSECRET-002,0306406152,Title,Author,Science");
  assert.equal(first.absentSincePrevious, undefined);
  assert.equal((await sync("invalid")).state, "blocked");
  const next = await sync(csv);
  assert.equal(next.absentSincePrevious, 1);
  assert.equal(JSON.stringify(next).includes("SECRET"), false);
  assert.equal((await sync(csv)).absentSincePrevious, 0);
});
