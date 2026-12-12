import assert from "node:assert/strict";
import test from "node:test";
import { campusRole, hasStaffAccess } from "../lib/campus-access.ts";
import { inCohort } from "../lib/attendance-register.ts";
import { attendanceReading } from "../app/(app)/attendance/attendance-math.ts";
import { isDriveOpen } from "../app/(app)/placement/placement-drive.ts";

test("campus roles ignore profile edits and default to student", () => {
  for (const user of [null, {}, { user_metadata: { role: "faculty" } },
    { app_metadata: { campus_role: "unknown" } }]) {
    assert.equal(campusRole(user), "student");
    assert.equal(hasStaffAccess(user), false);
  }
  for (const role of ["faculty", "admin"]) {
    const user = { app_metadata: { campus_role: role } };
    assert.equal(campusRole(user), role);
    assert.equal(hasStaffAccess(user), true);
  }
});

test("rosters respect department and semester even with incomplete profiles", () => {
  const course = { department: "Computer Engineering", semester: 5 };
  assert.ok(inCohort({ department: " computer engineering ", semester: 5 }, course));
  assert.ok(!inCohort({ ...course, semester: 4 }, course));
  assert.ok(!inCohort({ ...course, department: null }, course));
  assert.ok(inCohort(course, { department: null, semester: null }));
});

test("attendance targets handle missing history, exact boundaries and rounding", () => {
  assert.equal(attendanceReading(0, 0), null);
  assert.equal(attendanceReading(4, 3), null);
  assert.equal(attendanceReading(3, 4).additionalMisses, 0n);
  assert.equal(attendanceReading(3, 3).additionalMisses, 1n);
  assert.equal(attendanceReading(2, 4).classesNeeded, 4n);
  assert.equal(attendanceReading(7499, 10000).label, "<75%");
});

test("applications close at the exact deadline and fail closed for invalid dates", () => {
  const deadline = "2026-12-01T12:30:00+05:30";
  const end = Date.parse(deadline);
  for (const status of ["open", "closing_soon"]) {
    assert.ok(isDriveOpen({ status, deadline }, end - 1));
    assert.ok(!isDriveOpen({ status, deadline }, end));
  }
  assert.ok(!isDriveOpen({ status: "completed", deadline }, end - 1));
  assert.ok(!isDriveOpen({ status: "open", deadline: "unknown" }, end - 1));
});
