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

test("one-shot mode reports a single outcome without scheduling another read", async () => {
  for (const state of ["preview", "applied", "current", "changed", "failed", "limit", "blocked"]) {
    let calls = 0;
    const ok = await watchInventory({
      seconds: 60, watch: false, signal: new AbortController().signal,
      run: async () => { calls++; return { state }; },
      report: row => assert.equal(row.nextSeconds, null),
      wait: assert.fail,
    });
    assert.equal(calls, 1);
    assert.equal(ok, ["preview", "applied", "current"].includes(state));
  }
});

test("a shutdown during the wait cancels the next scheduled transaction", async () => {
  const controller = new AbortController();
  let calls = 0;
  const result = await watchInventory({
    seconds: 60, watch: true, signal: controller.signal,
    run: async () => { calls++; return { state: "current" }; },
    report: () => {},
    wait: async () => { controller.abort(); throw new Error("stopped"); },
  });
  assert.equal(calls, 1);
  assert.equal(result, true);
});
