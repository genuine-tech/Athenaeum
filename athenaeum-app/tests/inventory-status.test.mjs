import test from "node:test";
import assert from "node:assert/strict";
import { inventoryStatus, statusSummary } from "../lib/inventory-status.ts";

const finished = "2026-01-01T12:00:00.000Z";
const now = Date.parse(finished);
const audit = { mode: "audit", state: "verified", ok: true, expected: 5,
  missing: 0, changed: 0, stock: 4, available: 2, finished };

test("the admin response drops host, source, actor and issue details", () => {
  const result = inventoryStatus({ ...audit, project: "PRIVATE", reason: "PRIVATE",
    actor: "PRIVATE", issues: ["PRIVATE"] }, now);
  const { ok, ...safe } = audit;
  assert.equal(ok, true);
  assert.deepEqual(result, safe);
  const failed = inventoryStatus({ mode: "apply", state: "PRIVATE", ok: false, finished }, now);
  assert.deepEqual(failed, { mode: "apply", state: "failed", finished });
});

test("future, impossible and contradictory results cannot appear verified", () => {
  for (const change of [{ finished: "yesterday" }, { ok: false }, { missing: 1 }, { available: 5 },
    { stock: 1.5 }, { state: "drift" }, { expected: 0 }, { mode: "apply" }]) {
    assert.equal(inventoryStatus({ ...audit, ...change }, now), null);
  }
  assert.equal(inventoryStatus(audit, now - 1), null);
  assert.equal(inventoryStatus({ ...audit, state: "drift", changed: 2, ok: false }, now).changed, 2);
});

test("a preview cannot claim to have applied copies", () => {
  const job = { mode: "preview", state: "preview", finished, copies: 1, skipped: 2, ok: true };
  assert.equal(inventoryStatus(job, now).state, "preview");
  assert.equal(inventoryStatus({ ...job, state: "applied" }, now), null);
  assert.equal(inventoryStatus({ ...job, copies: 199 }, now), null);
  assert.equal(inventoryStatus({ ...job, mode: "apply", state: "applied" }, now).copies, 1);
});

test("summary labels distinguish read-only checks, proposed changes and committed additions", () => {
  const summarize = input => statusSummary(inventoryStatus(input, now));
  assert.match(summarize(audit).note, /Read-only audit.*2 of 4/);
  const drift = summarize({ ...audit, ok: false, state: "drift", missing: 1, changed: 2 });
  assert.equal(drift.warning, true);
  assert.match(drift.title, /1 missing.*2 changed/);
  const job = { finished, copies: 1, skipped: 2, ok: true };
  const preview = summarize({ ...job, mode: "preview", state: "preview" });
  assert.match(preview.note, /No changes made/);
  assert.match(preview.title, /1 copy ready/);
  const saved = summarize({ ...job, mode: "apply", state: "applied" });
  assert.equal(saved.title, "1 copy added");
  const replay = summarize({ ...job, mode: "apply", copies: 0, state: "current" });
  assert.equal(replay.title, "2 copies already registered");
});

test("recovery instructions avoid promising a write when delivery is unresolved", () => {
  const failed = { mode: "apply", state: "unresolved_delivery", ok: false, finished };
  const summary = statusSummary(inventoryStatus(failed, now));
  assert.equal(summary.warning, true);
  assert.match(summary.note, /Replay the last complete export/);
});
