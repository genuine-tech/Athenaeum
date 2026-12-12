import { useId, useRef, useState } from "react";
import { ChevronDown, Download, Search, UserRoundCheck } from "lucide-react";
import { campusToday, inCohort, timeSlots } from "@/lib/attendance-register";
import { campusRequest } from "@/lib/campus-request";
import { recordDate } from "@/lib/academic-records";
import { downloadText } from "@/lib/download-text";
import type { CourseRecord } from "./attendance-math";
import styles from "./roll-call.module.css";

export type RosterStudent = {
  id: string;
  department: string | null;
  semester: number | null;
  roll_no: string;
  name: string;
};

const marks = ["Present", "Absent", "Late", "Excused"] as const;
type Mark = (typeof marks)[number];

function normalize(value: string) {
  return value.trim().normalize().toLocaleLowerCase("en-IN");
}

function RosterRow({
  student,
  mark,
  disabled,
  onMark,
}: {
  student: RosterStudent;
  mark?: Mark;
  disabled: boolean;
  onMark: (mark?: Mark) => void;
}) {
  const field = useId();

  return (
    <li className={styles.student}>
      <div>
        <h4>{student.name || "Unnamed student"}</h4>
        <p className={styles.studentMeta}>
          {student.roll_no || "Roll number unavailable"}
          {mark === undefined && <span>Unmarked</span>}
        </p>
      </div>
      <fieldset disabled={disabled} className={styles.choices}>
        <legend className="sr-only">
          Attendance for {student.name || student.roll_no}
        </legend>
        {marks.map((option) => (
          <label key={option} data-mark={option}>
            <input
              className="sr-only"
              type="radio"
              name={field}
              value={option}
              checked={mark === option}
              onChange={() => onMark(option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className={styles.clearMark}
        aria-label={`Clear mark for ${student.name || student.roll_no}`}
        aria-disabled={disabled || mark === undefined || undefined}
        onClick={() => {
          if (!disabled && mark !== undefined) onMark();
        }}
      >
        Clear
      </button>
    </li>
  );
}

export default function FacultyRollCall({
  account,
  courses,
  students: roster,
  hidden,
}: {
  account: string;
  courses: (CourseRecord & { department: string | null; semester: number | null })[];
  students: RosterStudent[];
  hidden: boolean;
}) {
  const [courseId, setCourseId] = useState("");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [query, setQuery] = useState("");
  const [drafts, setDrafts] = useState(
    () => new Map<string, Map<string, Mark>>(),
  );
  const search = useRef<HTMLInputElement>(null);

  const course = courses.find((item) => item.id === courseId);
  const students = course ? roster.filter(student => inCohort(student, course)) : [];
  const day = recordDate(date);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(() => new Set<string>());
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  const key = JSON.stringify([courseId, date, slot]);
  const draft = drafts.get(key);
  const ready = !!(course && day && date <= campusToday() && timeSlots.includes(slot) && students.length);
  const editable = ready && !saving && !saved.has(key);
  const totals: Record<Mark, number> = {
    Present: 0,
    Absent: 0,
    Late: 0,
    Excused: 0,
  };
  for (const student of students) {
    const mark = draft?.get(student.id);
    if (mark) totals[mark]++;
  }
  const marked = Object.values(totals).reduce(
    (total, count) => total + count,
    0,
  );
  const unmarked = students.length - marked;
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const filtered = students.filter((student) => {
    const target = normalize(`${student.name} ${student.roll_no}`);
    return words.every((word) => target.includes(word));
  });

  function setStudentMark(id: string, mark?: Mark) {
    if (!editable) return;
    setDrafts((previous) => {
      const next = new Map(previous);
      const session = new Map(previous.get(key));
      if (mark) session.set(id, mark);
      else session.delete(id);
      if (session.size) next.set(key, session);
      else next.delete(key);
      return next;
    });
  }

  function markUnmarkedPresent() {
    if (!editable || unmarked === 0) return;
    setDrafts((previous) => {
      const next = new Map(previous);
      const session = new Map(previous.get(key));
      for (const student of students) {
        if (!session.has(student.id)) session.set(student.id, "Present");
      }
      next.set(key, session);
      return next;
    });
  }

  async function saveRegister() {
    if (!editable || unmarked || !course || !draft) return;
    setSaving(true);
    setFailure(undefined);
    try {
      const response = await campusRequest("/api/attendance", account, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_id: course.id, lecture_date: date, slot_time: slot,
          records: students.map(student => ({
            student_id: student.id, status: draft.get(student.id)?.toLowerCase(),
          })),
        }),
      });
      if (!response.ok) {
        const message = response.status === 409 ? "Attendance already exists for this class. No marks were overwritten."
          : response.status === 422 ? "The roster changed. Export this draft before reloading."
          : "Couldn’t save attendance. Your draft is still here.";
        setFailure({ key, message });
        return;
      }
      setSaved(previous => new Set(previous).add(key));
    } catch {
      setFailure({ key, message: "Couldn’t confirm the save. Keep this draft and retry." });
    } finally {
      setSaving(false);
    }
  }

  function exportDraft() {
    if (!ready || !course || !day) return;

    const code = (course.code || "course")
      .replace(/[^a-z0-9_-]/gi, "-")
      .slice(0, 40);
    const start = slot.slice(0, 5).replace(":", "");
    downloadText(`roll-call-${code}-${date}-${start}.txt`, [
      saved.has(key) ? "SAVED ATTENDANCE REGISTER" : "UNSAVED ATTENDANCE DRAFT",
      "",
      `Course: ${course.name}${course.code ? ` (${course.code})` : ""}`,
      `Class date: ${day.full}`,
      `Time slot: ${slot}`,
      `Total students: ${students.length}`,
      `Present: ${totals.Present} | Absent: ${totals.Absent} | Late: ${totals.Late} | Excused: ${totals.Excused} | Unmarked: ${unmarked}`,
      "",
      ...students.map(
        (student) =>
          `${student.roll_no} | ${student.name} | ${draft?.get(student.id) ?? "Unmarked"}`,
      ),
    ]);
  }

  return (
    <div hidden={hidden}>
      <section className={styles.rollCall} aria-labelledby="faculty-heading">
        <header className={styles.session}>
          <h2 id="faculty-heading">Faculty roll call</h2>
          <p>
            Choose a course to see students in its department and semester. Review every mark before saving.
          </p>
          {courses.length > 0 && roster.length > 0 && (
            <div className={styles.sessionFields}>
              <label>
                <span>Course</span>
                <span className={styles.select}>
                  <select
                    value={courseId}
                    onChange={(event) => setCourseId(event.currentTarget.value)}
                  >
                    <option value="">Choose a course</option>
                    {courses.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.code ? `${item.code} · ${item.name}` : item.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" />
                </span>
              </label>
              <label>
                <span>Class date</span>
                <input
                  type="date"
                  max={campusToday()}
                  value={date}
                  onChange={(event) => setDate(event.currentTarget.value)}
                />
              </label>
              <label>
                <span>Time slot</span>
                <span className={styles.select}>
                  <select
                    value={slot}
                    onChange={(event) => setSlot(event.currentTarget.value)}
                  >
                    <option value="">Choose a time</option>
                    {timeSlots.map((time) => (
                      <option key={time}>{time}</option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" />
                </span>
              </label>
            </div>
          )}
        </header>

        {!courses.length || !roster.length || !students.length ? (
          <p className={styles.empty} role="status">
            {!courses.length ? "No courses are available."
              : !roster.length ? "No student accounts are registered yet."
              : !course ? "Choose a course to load the roster."
              : "No student profiles match this course’s department and semester."}
          </p>
        ) : (
          <>
            <section className={styles.roster} aria-labelledby="roster-heading">
              <div className={styles.rosterHeader}>
                <div>
                  <h3 id="roster-heading">Class roster</h3>
                  <p role="status">
                    {marked} of {students.length} marked
                    {words.length
                      ? ` · ${filtered.length} matching your search`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.secondary}
                  aria-disabled={!editable || unmarked === 0 || undefined}
                  onClick={markUnmarkedPresent}
                >
                  <UserRoundCheck aria-hidden="true" /> Mark all unmarked
                  present
                </button>
              </div>
              <div className={styles.searchRow}>
                <label className={styles.search}>
                  <span className="sr-only">Search students</span>
                  <Search aria-hidden="true" />
                  <input
                    ref={search}
                    type="search"
                    placeholder="Name or student ID"
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                  />
                </label>
                {words.length > 0 && (
                  <button
                    type="button"
                    className={styles.clearMark}
                    onClick={() => {
                      setQuery("");
                      search.current?.focus();
                    }}
                  >
                    Clear search
                  </button>
                )}
              </div>
              <p className={styles.sessionNote}>
                {ready
                  ? `${day.full} · ${slot}`
                  : "Choose a course, date and time slot to start marking."}
              </p>
              {filtered.length ? (
                <ul className={styles.list} role="list">
                  {filtered.map((student) => (
                    <RosterRow
                      key={student.id}
                      student={student}
                      disabled={!editable}
                      mark={draft?.get(student.id)}
                      onMark={(mark) => setStudentMark(student.id, mark)}
                    />
                  ))}
                </ul>
              ) : (
                <p className={styles.empty}>No students match your search.</p>
              )}
            </section>
            <footer className={styles.footer}>
              <div>
                <p className={styles.counts}>
                  <strong>{totals.Present}</strong> present ·{" "}
                  <strong>{totals.Absent}</strong> absent ·{" "}
                  <strong>{totals.Late}</strong> late ·{" "}
                  <strong>{totals.Excused}</strong> excused ·{" "}
                  <strong>{unmarked}</strong> unmarked
                </p>
                <p>
                  {saved.has(key) ? "Export a copy of this saved register." : ready
                    ? "Export includes the entire roster. Unsaved changes are lost on reload."
                    : "Choose a course, date and time slot to export."}
                </p>
              </div>
              <button
                type="button"
                className={styles.secondary}
                aria-disabled={!ready || undefined}
                onClick={exportDraft}
              >
                <Download aria-hidden="true" /> Export register
              </button>
              <button type="button" className={styles.primary} onClick={saveRegister}
                aria-disabled={!editable || unmarked > 0 || undefined}>
                {saved.has(key) ? "Saved" : saving ? "Saving…" : "Save attendance"}
              </button>
              <p role="status">
                {saved.has(key) ? `Attendance saved for ${marked} ${marked === 1 ? "student" : "students"}.` : failure?.key === key ? failure.message : ""}
              </p>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
