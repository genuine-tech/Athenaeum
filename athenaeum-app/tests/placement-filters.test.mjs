import assert from "node:assert/strict";
import test from "node:test";
import {
  compareDeadlines, isDriveOpen, matchesRequirements, parseCgpa,
} from "../app/(app)/placement/placement-drive.ts";

const now = Date.parse("2026-12-15T00:00:00Z");
const drive = {
  status: "open", deadline: new Date(now + 5000).toISOString(),
  min_cgpa: 7.5, eligible_branches: ["Computer Engineering"],
};

test("CGPA supports decimal keyboards and distinguishes blank from zero", () => {
  assert.equal(parseCgpa(" "), null);
  assert.equal(parseCgpa("0"), 0);
  assert.equal(parseCgpa("7,5"), 7.5);
  assert.equal(parseCgpa("10.0"), 10);
  for (const input of ["-1", "10.1", "7e0", "abc", "7..5"]) {
    assert.ok(Number.isNaN(parseCgpa(input)));
  }
});

test("requirements are inclusive and missing fields cannot prove a match", () => {
  assert.ok(matchesRequirements(drive, "Computer Engineering", 7.5));
  assert.ok(!matchesRequirements(drive, "Computer", 8));
  assert.ok(!matchesRequirements(drive, "", 7.49));
  const unknown = { ...drive, min_cgpa: null, eligible_branches: [] };
  assert.ok(matchesRequirements(unknown, "", null));
  assert.ok(!matchesRequirements(unknown, "", 10));
  assert.ok(!matchesRequirements(unknown, "Computer Engineering", null));
});

test("upcoming deadlines sort first and expire at the exact closing time", () => {
  const soon = { status: "closing_soon", deadline: new Date(now + 1).toISOString() };
  const closed = { ...drive, status: "closed" };
  const invalid = { ...drive, deadline: "TBA" };
  const sorted = [closed, drive, invalid, soon].sort((a, b) => compareDeadlines(a, b, now));
  assert.deepEqual(sorted, [soon, drive, closed, invalid]);
  assert.ok(!isDriveOpen(soon, now + 1));
});
