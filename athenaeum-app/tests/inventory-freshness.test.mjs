import assert from "node:assert/strict";
import test from "node:test";
import { inventoryFreshness, ageLabel } from "../lib/inventory-freshness.ts";

const finished = "2026-12-12T18:28:00.000Z";
const time = Date.parse(finished);
const minute = 60000;

test("overdue begins only after a complete interval and execution allowance", () => {
  for (const interval of [5, 15, 60, 1440]) {
    const deadline = time + (interval + 4) * minute;
    assert.equal(inventoryFreshness(finished, interval, deadline).overdue, false);
    assert.equal(inventoryFreshness(finished, interval, deadline + 1).overdue, true);
    assert.equal(inventoryFreshness(finished, interval, time).overdue, false);
  }
});

test("legacy results show their age without guessing the schedule", () => {
  for (const interval of [null, undefined, "15", 0, 4, 15.5, 1441]) {
    assert.deepEqual(inventoryFreshness(finished, interval, time + 720 * minute),
      { ageMinutes: 720, intervalMinutes: null, overdue: false });
  }
  assert.throws(() => inventoryFreshness(finished, 15, time - 1));
  assert.throws(() => inventoryFreshness("bad date", 15, time));
});

test("age remains readable across midnight and long gaps", () => {
  assert.equal(ageLabel(0), "Just now");
  assert.equal(ageLabel(59), "59 min ago");
  assert.equal(ageLabel(60), "1 hr ago");
  assert.equal(ageLabel(1439), "23 hr ago");
  assert.equal(ageLabel(1440), "1 day ago");
  assert.equal(ageLabel(3000), "2 days ago");
});
