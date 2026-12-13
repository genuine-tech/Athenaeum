import { categories, marks, weekdays, type Kind, type Register, type Row } from "@/lib/record-editor";

export function studentName(data: Register, id: unknown) {
  const student = data.students.find(s => s.id === id);
  return (student?.full_name || "Student") + " · " + String(id).slice(0, 8);
}

export function courseName(data: Register, id: unknown) {
  const course = data.courses.find(c => c.id === id);
  return course ? [course.code, course.name, course.department, "Sem " + course.semester].filter(Boolean).join(" · ") : "Unavailable";
}

export function rowTitle(data: Register, kind: Kind, row: Row) {
  if (kind === "notices") return String(row.title);
  if (kind === "timetable") return [row.day_of_week, String(row.start_time).slice(0, 5),
    row.room, courseName(data, row.subject_id)].join(" · ");
  return studentName(data, row.student_id) + " · " +
    (kind === "attendance" ? row.slot_time + " · " + row.status : row.grade);
}

export function CourseOptions({ data }: { data: Register }) {
  return <>
    <option value="">Select a course</option>
    {data.courses.filter(c => c.department && c.semester).map(c =>
      <option key={c.id} value={c.id}>{courseName(data, c.id)}</option>)}
  </>;
}

export default function RecordFields({ data, kind, row }: { data: Register; kind: Kind; row?: Row }) {
  const value = (key: string) => String(row?.[key] ?? "");
  if (kind === "grades") return <>
    {!row && <label>Student
      <select name="student_id" required defaultValue="">
        <option value="">Select a student</option>
        {data.students.map(s => <option key={s.id} value={s.id}
          disabled={data.rows.some(r => r.student_id === s.id)}>{studentName(data, s.id)}</option>)}
      </select>
    </label>}
    <label>Internal / 30<input name="internal_marks" type="number" min="0" max="30" step="0.01" required defaultValue={value("internal_marks")} /></label>
    <label>End-term / 70<input name="end_term_marks" type="number" min="0" max="70" step="0.01" required defaultValue={value("end_term_marks")} /></label>
    <label>Grade<input name="grade" required maxLength={10} defaultValue={value("grade")} /></label>
    <label>Credits<input name="credits" type="number" min="0" max="99" required defaultValue={value("credits")} /></label>
  </>;
  if (kind === "notices") return <>
    <label>Title<input name="title" maxLength={160} required defaultValue={value("title")} /></label>
    <label>Category<select name="category" defaultValue={value("category") || "general"}>
      {categories.map(c => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
    </select></label>
    <label>Announcement<textarea name="content" maxLength={4000} rows={4} required defaultValue={value("content")} /></label>
    <label><input type="checkbox" name="urgent" defaultChecked={row?.urgent === true} /> Mark as urgent</label>
  </>;
  if (kind === "attendance") return <label>Correct attendance to
    <select name="status" required defaultValue={value("status")}>
      {marks.map(m => <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</option>)}
    </select>
  </label>;
  return <>
    {!row && <label>Course<select name="subject_id" defaultValue="" required><CourseOptions data={data} /></select></label>}
    <label>Day<select name="day_of_week" defaultValue={value("day_of_week") || "Monday"}>
      {weekdays.map(day => <option key={day}>{day}</option>)}
    </select></label>
    <label>Starts<input type="time" name="start_time" required defaultValue={value("start_time").slice(0, 5)} /></label>
    <label>Ends<input type="time" name="end_time" required defaultValue={value("end_time").slice(0, 5)} /></label>
    <label>Room<input name="room" required maxLength={80} defaultValue={value("room")} /></label>
    <label>Instructor<input name="faculty_name" required maxLength={100} defaultValue={value("faculty_name")} /></label>
  </>;
}
