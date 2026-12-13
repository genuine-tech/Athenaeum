import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function exerciseRecords(db, t) {
  const query = async (sql, values) => (await db.query(sql, values)).rows;
  await db.exec("reset role");
  const account = async role => (await query(
    "insert into auth.users(id,email,raw_app_meta_data) values(gen_random_uuid(),$1,$2) returning id",
    ["records-" + role + "@example.test", JSON.stringify({ campus_role: role })]))[0].id;
  const student = await account("student");
  const faculty = await account("faculty");
  await db.exec("set role service_role");
  const [course, other] = await query("select id from subjects order by semester");
  const save = async (kind, id, revision, fields, actor = faculty) => (await query(
    "select save_academic_record($1,$2,$3,$4,$5) as id",
    [actor, kind, id, revision, JSON.stringify(fields)]))[0].id;

  await t.test("grades require a current roster, staff role and unmodified revision", async () => {
    const marks = { subject_id: course.id, student_id: student, internal_marks: 25,
      end_term_marks: 52, grade: "B+", credits: 4 };
    const id = randomUUID();
    await assert.rejects(save("grades", id, 0, marks, student), { code: "42501" });
    await assert.rejects(save("grades", id, 0, marks), /Roster changed/);
    await query(`update profiles set department=s.department, semester=s.semester
      from subjects s where profiles.id=$1 and s.id=$2`, [student, course.id]);
    assert.equal(await save("grades", id, 0, marks), id);
    assert.equal(await save("grades", randomUUID(), 0, marks), null);
    assert.equal(await save("grades", id, 1, { ...marks, internal_marks: 28 }), id);
    assert.equal(await save("grades", id, 1, marks), null);
    const [row] = await query("select * from student_grades where id=$1", [id]);
    assert.equal(Number(row.internal_marks), 28);
  });

  await t.test("adjacent classes work, overlapping cohorts, rooms and instructors do not", async () => {
    const slot = { subject_id: course.id, day_of_week: "Monday", start_time: "09:00",
      end_time: "10:00", room: "Hall A", faculty_name: "Staff One" };
    const id = randomUUID();
    assert.equal(await save("timetable", id, 0, slot), id);
    for (const change of [
      { room: "B", faculty_name: "Two" },
      { subject_id: other.id, room: "hall a", faculty_name: "Two" },
      { subject_id: other.id, room: "B" },
    ]) await assert.rejects(save("timetable", randomUUID(), 0, { ...slot, ...change }), /Schedule conflict/);
    assert.ok(await save("timetable", randomUUID(), 0, { ...slot, start_time: "10:00", end_time: "11:00" }));
    assert.equal(await save("timetable", id, 1, { ...slot, room: "C" }), id);
    assert.equal(await save("timetable", id, 1, slot), null);
  });

  await t.test("notice publisher and attendance marker come from the authenticated actor", async () => {
    const notice = { title: "Test", category: "exam", content: "Instructions", urgent: false, published_by: "Fake" };
    const id = await save("notices", randomUUID(), 0, notice);
    assert.equal(await save("notices", id, 1, { ...notice, urgent: true }), id);
    const [row] = await query("select * from college_notices where id=$1", [id]);
    assert.equal(row.published_by, "records-faculty");
    assert.equal(row.urgent, true);
    const [mark] = await query("insert into attendance_records(student_id,subject_id) values ($1,$2) returning id", [student, course.id]);
    assert.equal(await save("attendance", mark.id, 1, { status: "late" }), mark.id);
    assert.equal(await save("attendance", mark.id, 1, { status: "absent" }), null);
    const [updated] = await query("select * from attendance_records where id=$1", [mark.id]);
    assert.equal(updated.marked_by, faculty);
    assert.equal(updated.status, "late");
    for (const role of ["anon", "authenticated"]) {
      await db.exec("reset role; set role " + role);
      await assert.rejects(save("notices", id, 2, notice), /permission denied/);
    }
  });
}
