import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { recordInput } from "../lib/record-editor.ts";

const id = randomUUID(), subject_id = randomUUID(), student_id = randomUUID();
const read = (kind, fields, revision = 0) => recordInput({ kind, id, revision, fields });
test("grades accept zero and precise marks within the displayed scale", () => {
  const row = { subject_id, student_id, internal_marks: 0, end_term_marks: 69.75, grade: " B ", credits: 4 };
  assert.equal(read("grades", row).fields.grade, "B");
  for (const patch of [{ internal_marks: 31 }, { internal_marks: null }, { end_term_marks: 71 },
    { end_term_marks: 20.123 }, { credits: 1.5 }, { grade: " " }, { student_id: "" }])
    assert.equal(read("grades", { ...row, ...patch }), null);
});

test("class times and rooms must describe a real interval", () => {
  const row = { subject_id, day_of_week: "Friday", room: "A", start_time: "09:30", end_time: "10:00", faculty_name: "Tutor" };
  assert.ok(read("timetable", row));
  for (const patch of [{ end_time: "09:30" }, { start_time: "25:00" }, { day_of_week: "Sunday" }, { room: " " }])
    assert.equal(read("timetable", { ...row, ...patch }), null);
});

test("only correction fields survive and browser-supplied authors are ignored", () => {
  const row = { title: " Notice ", content: "Exam", category: "exam", urgent: false, published_by: "Forged" };
  assert.equal(read("notices", row).fields.published_by, undefined);
  assert.equal(read("notices", { ...row, urgent: "false" }), null);
  assert.equal(read("attendance", { status: "late" }), null);
  assert.deepEqual(read("attendance", { status: "late", student_id }, 1).fields, { status: "late" });
  for (const body of [null, {}, { id, kind: "unknown" }]) assert.equal(recordInput(body), null);
});
