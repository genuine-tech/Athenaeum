import assert from "node:assert/strict";
import test from "node:test";
import { attendanceReading, parsePlannedClasses } from "../app/(app)/attendance/attendance-math.ts";

test("recovery plans use the minimum consecutive classes needed for 75%", () => {
  for (let total = 1; total <= 120; total++) {
    for (let attended = 0; attended <= total; attended++) {
      const reading = attendanceReading(attended, total);
      const n = parsePlannedClasses(String(reading.classesNeeded));
      assert.ok(Number.isSafeInteger(n));
      assert.ok((attended + n) / (total + n) >= 0.75);
      if (n > 0) assert.ok(4 * (attended + n - 1) < 3 * (total + n - 1));
      assert.equal(reading.below, n > 0);
    }
  }
});

test("rounding cannot hide a shortfall", () => {
  const reading = attendanceReading(7499, 10000);
  assert.equal(reading.label, "<75%");
  assert.equal(reading.classesNeeded, 4n);
});

test("empty and inconsistent records produce no recovery plan", () => {
  for (const counts of [[0, 0], [-1, 2], [4, 3], [1.2, 3]]) {
    assert.equal(attendanceReading(...counts), null);
  }
});
