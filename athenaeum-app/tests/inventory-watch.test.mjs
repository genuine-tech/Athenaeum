import assert from "node:assert/strict";
import test from "node:test";
import { watchInventory } from "../scripts/inventory-watch.mjs";

test("non-overlapping cycles back off, recover and stop when the administrator loses access", async () => {
  const states = ["failed","failed","failed","failed","failed","current","forbidden"];
  const report = [], delays = [];
  const result = await watchInventory({
    seconds: 60, watch: true, signal: new AbortController().signal,
    run: async () => ({ state: states.shift() }),
    report: row => report.push(row.nextSeconds),
    wait: async ms => delays.push(ms / 1000),
  });
  assert.equal(result, false);
  assert.deepEqual(report, [60,120,240,480,480,60,null]);
  assert.deepEqual(delays, report.slice(0,-1));
});
